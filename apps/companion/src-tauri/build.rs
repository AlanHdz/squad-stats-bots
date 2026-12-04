fn main() {
    println!("cargo:rerun-if-env-changed=COMPANION_SERVER_URL");
    println!("cargo:rerun-if-env-changed=COMPANION_APP_KEY");
    tauri_build::build()
}
