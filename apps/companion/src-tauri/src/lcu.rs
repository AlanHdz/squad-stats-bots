use std::{
    ffi::OsStr,
    path::{Path, PathBuf},
    time::Duration,
};

use anyhow::{Context, Result, bail};
use reqwest::{Certificate, Client, StatusCode};
use serde::de::DeserializeOwned;
use sysinfo::{ProcessRefreshKind, ProcessesToUpdate, System, UpdateKind};

const RIOT_CA: &[u8] = include_bytes!("../../riotgames.pem");
const DEFAULT_TIMEOUT: Duration = Duration::from_secs(10);

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Credentials {
    pub port: u16,
    pub password: String,
}

#[derive(Clone)]
pub struct Lcu {
    base_url: String,
    password: String,
    http: Client,
}

impl Lcu {
    pub fn new(creds: Credentials) -> Result<Self> {
        let builder = Client::builder()
            .add_root_certificate(Certificate::from_pem(RIOT_CA).context("riotgames.pem inválido")?)
            .danger_accept_invalid_hostnames(true)
            .no_proxy();

        #[cfg(target_os = "macos")]
        let builder = builder.danger_accept_invalid_certs(true);

        Ok(Self {
            base_url: format!("https://127.0.0.1:{}", creds.port),
            password: creds.password,
            http: builder.build()?,
        })
    }

    pub async fn get<T: DeserializeOwned>(&self, path: &str) -> Result<T> {
        self.get_with_timeout(path, DEFAULT_TIMEOUT).await
    }

    pub async fn get_with_timeout<T: DeserializeOwned>(&self, path: &str, timeout: Duration) -> Result<T> {
        match self.get_opt_with_timeout(path, timeout).await? {
            Some(value) => Ok(value),
            None => bail!("{path} → 404"),
        }
    }

    pub async fn get_opt<T: DeserializeOwned>(&self, path: &str) -> Result<Option<T>> {
        self.get_opt_with_timeout(path, DEFAULT_TIMEOUT).await
    }

    pub async fn get_opt_slow<T: DeserializeOwned>(&self, path: &str) -> Result<Option<T>> {
        self.get_opt_with_timeout(path, Duration::from_secs(45)).await
    }

    async fn get_opt_with_timeout<T: DeserializeOwned>(&self, path: &str, timeout: Duration) -> Result<Option<T>> {
        let Some(bytes) = self.get_bytes(path, timeout).await? else {
            return Ok(None);
        };
        serde_json::from_slice(&bytes)
            .map(Some)
            .with_context(|| format!("{path} → el JSON no coincide con el struct"))
    }

    pub async fn get_bytes(&self, path: &str, timeout: Duration) -> Result<Option<Vec<u8>>> {
        let res = self
            .http
            .get(format!("{}{}", self.base_url, path))
            .basic_auth("riot", Some(&self.password))
            .timeout(timeout)
            .send()
            .await
            .with_context(|| format!("{path} → sin respuesta del cliente"))?;

        let status = res.status();
        if status == StatusCode::NOT_FOUND {
            return Ok(None);
        }
        if !status.is_success() {
            let body = res.text().await.unwrap_or_default();
            let preview: String = body.chars().take(200).collect();
            bail!("{path} → {status}: {preview}");
        }
        Ok(Some(res.bytes().await?.to_vec()))
    }
}

pub fn discover(sys: Option<&mut System>) -> Option<Credentials> {
    let mut dirs = Vec::new();

    if let Some(sys) = sys {
        match scan_processes(sys) {
            Scan::Found(creds) => return Some(creds),
            Scan::Running { exe_dirs } => dirs = exe_dirs,
            Scan::NotRunning => {}
        }
    }

    dirs.extend(default_dirs());
    dirs.iter().find_map(|dir| read_lockfile(&dir.join("lockfile")))
}

enum Scan {
    Found(Credentials),
    Running { exe_dirs: Vec<PathBuf> },
    NotRunning,
}

fn scan_processes(sys: &mut System) -> Scan {
    sys.refresh_processes_specifics(ProcessesToUpdate::All, true, ProcessRefreshKind::nothing());
    let pids: Vec<_> = sys
        .processes()
        .values()
        .filter(|p| is_client_ux(p.name()))
        .map(|p| p.pid())
        .collect();
    if pids.is_empty() {
        return Scan::NotRunning;
    }

    sys.refresh_processes_specifics(
        ProcessesToUpdate::Some(&pids),
        false,
        ProcessRefreshKind::nothing()
            .with_cmd(UpdateKind::Always)
            .with_exe(UpdateKind::OnlyIfNotSet),
    );

    let mut exe_dirs = Vec::new();
    for pid in pids {
        let Some(process) = sys.process(pid) else { continue };
        let args: Vec<String> = process
            .cmd()
            .iter()
            .map(|a| a.to_string_lossy().into_owned())
            .collect();

        let port = arg_value(&args, "--app-port=").and_then(|v| v.parse().ok());
        let password = arg_value(&args, "--remoting-auth-token=");
        if let (Some(port), Some(password)) = (port, password) {
            return Scan::Found(Credentials { port, password });
        }

        if let Some(exe) = process.exe() {
            exe_dirs.extend(exe.ancestors().skip(1).take(8).map(Path::to_path_buf));
        }
    }
    Scan::Running { exe_dirs }
}

fn is_client_ux(name: &OsStr) -> bool {
    let name = name.to_string_lossy();
    name.eq_ignore_ascii_case("LeagueClientUx.exe") || name == "LeagueClientUx"
}

fn arg_value(args: &[String], prefix: &str) -> Option<String> {
    args.iter()
        .find_map(|a| a.strip_prefix(prefix))
        .map(|v| v.trim_matches('"').to_string())
        .filter(|v| !v.is_empty())
}

fn default_dirs() -> Vec<PathBuf> {
    let mut dirs = Vec::new();
    if let Ok(dir) = std::env::var("LOL_DIR") {
        dirs.push(PathBuf::from(dir));
    }
    dirs.push(PathBuf::from(r"C:\Riot Games\League of Legends"));
    dirs.push(PathBuf::from("/Applications/League of Legends.app/Contents/LoL"));
    dirs
}

fn read_lockfile(path: &Path) -> Option<Credentials> {
    let raw = std::fs::read_to_string(path).ok()?;
    let parts: Vec<&str> = raw.trim().split(':').collect();
    if parts.len() < 5 {
        return None;
    }
    Some(Credentials {
        port: parts[2].parse().ok()?,
        password: parts[3].to_string(),
    })
}
