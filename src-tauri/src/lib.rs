mod commands;
mod http;

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_store::Builder::new().build())
        .manage(commands::AppState::default())
        .invoke_handler(tauri::generate_handler![
            commands::send_request,
            commands::cancel_request,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
