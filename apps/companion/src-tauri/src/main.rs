#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod agent;
mod api;
mod assets;
mod cache;
mod commands;
mod config;
mod lcu;
mod model;
mod ranked;
mod state;
mod timeline;

use std::{path::PathBuf, sync::Arc};

use tauri::{
    AppHandle, Manager, WindowEvent,
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
};
use tauri_plugin_autostart::{MacosLauncher, ManagerExt};
use tauri_plugin_log::{RotationStrategy, Target, TargetKind};

use crate::{
    api::Api,
    cache::Cache,
    state::{Shared, StatusMenuItem},
};

fn main() {
    let args: Vec<String> = std::env::args().collect();
    if let Some(i) = args.iter().position(|a| a == "--dump") {
        let dir = PathBuf::from(args.get(i + 1).map(String::as_str).unwrap_or("dump"));
        let count = args.get(i + 2).and_then(|n| n.parse().ok()).unwrap_or(5);
        let runtime = tokio::runtime::Runtime::new().expect("no pude crear el runtime de tokio");
        if let Err(err) = runtime.block_on(agent::dump(dir, count)) {
            eprintln!("Error: {err:#}");
            std::process::exit(1);
        }
        return;
    }

    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| show_main_window(app)))
        .plugin(
            tauri_plugin_log::Builder::new()
                .level(log::LevelFilter::Info)
                .level_for("lol_companion", log::LevelFilter::Debug)
                .targets([
                    Target::new(TargetKind::Stdout),
                    Target::new(TargetKind::LogDir { file_name: None }),
                ])
                .max_file_size(1_000_000)
                .rotation_strategy(RotationStrategy::KeepOne)
                .build(),
        )
        .plugin(tauri_plugin_autostart::init(MacosLauncher::LaunchAgent, None))
        .register_asynchronous_uri_scheme_protocol("lcu", |ctx, request, responder| {
            let shared = ctx.app_handle().state::<Arc<Shared>>().inner().clone();
            let path = request.uri().path().to_string();
            tauri::async_runtime::spawn(async move {
                responder.respond(assets::serve_image(shared, path).await);
            });
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_state,
            commands::set_server_url,
            commands::set_autostart,
            commands::sync_now,
            commands::get_accounts,
            commands::get_matches,
            commands::get_match,
            commands::get_game_data,
            commands::get_ranked,
            commands::get_timeline,
        ])
        .setup(|app| {
            setup(app)?;
            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                let _ = window.hide();
            }
        })
        .run(tauri::generate_context!())
        .expect("error al iniciar Squad Stats");
}

fn setup(app: &mut tauri::App) -> Result<(), Box<dyn std::error::Error>> {
    #[cfg(target_os = "macos")]
    app.set_activation_policy(tauri::ActivationPolicy::Accessory);

    let dir = app.path().app_data_dir()?;
    std::fs::create_dir_all(&dir)?;
    let first_run = !config::config_exists(&dir);
    let config = config::load_config(&dir)?;
    let synced = config::load_synced(&dir);
    let cache = Cache::open(&dir)?;
    log::info!(
        "Squad Stats v{} · datos en {} · {} partidas en caché · {} subidas",
        env!("CARGO_PKG_VERSION"),
        dir.display(),
        cache.len(),
        synced.len()
    );

    let shared = Arc::new(Shared::new(dir, Api::new()?, cache, config, synced));
    app.manage(shared.clone());

    create_tray(app)?;

    if first_run {
        if let Err(err) = app.autolaunch().enable() {
            log::warn!("No pude activar el inicio automático: {err}");
        }
        show_main_window(app.handle());
    }

    tauri::async_runtime::spawn(agent::run(app.handle().clone(), shared));
    Ok(())
}

fn create_tray(app: &tauri::App) -> tauri::Result<()> {
    let status = MenuItem::with_id(app, "status", "Esperando a que abras LoL", false, None::<&str>)?;
    let open = MenuItem::with_id(app, "open", "Abrir Squad Stats", true, None::<&str>)?;
    let sync = MenuItem::with_id(app, "sync", "Sincronizar ahora", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Salir", true, None::<&str>)?;
    let separator = PredefinedMenuItem::separator(app)?;
    let menu = Menu::with_items(app, &[&status, &separator, &open, &sync, &quit])?;
    app.manage(StatusMenuItem(status));

    let mut tray = TrayIconBuilder::with_id("main")
        .tooltip("Squad Stats")
        .menu(&menu)
        .show_menu_on_left_click(cfg!(target_os = "macos"))
        .on_menu_event(|app, event| match event.id.as_ref() {
            "open" => show_main_window(app),
            "sync" => app.state::<Arc<Shared>>().sync_now.notify_one(),
            "quit" => app.exit(0),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                if !cfg!(target_os = "macos") {
                    show_main_window(tray.app_handle());
                }
            }
        });
    if let Some(icon) = app.default_window_icon() {
        tray = tray.icon(icon.clone());
    }
    tray.build(app)?;
    Ok(())
}

pub fn show_main_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}
