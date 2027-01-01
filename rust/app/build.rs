fn main() { if std::env::var_os("CARGO_FEATURE_PORTABLE").is_some() { pack(); } tauri_build::build() }

/// The portable Windows app is one file, so it has inside it what the other versions have beside them.
fn pack() {
    let conf: serde_json::Value = serde_json::from_slice(&std::fs::read("tauri.conf.json").unwrap()).unwrap();
    let from: Vec<_> = conf["bundle"]["resources"].as_object().unwrap().iter().map(|(from, to)| { println!("cargo:rerun-if-changed={from}"); (from.into(), to.as_str().unwrap().trim_end_matches('/').trim_start_matches("inside/").to_string()) }).collect();
    println!("cargo:rustc-env=KAKUEKI_PACK={}", kakueki_pack::make(&from, &std::path::Path::new(&std::env::var("OUT_DIR").unwrap()).join("pack.bin")).unwrap());
}
