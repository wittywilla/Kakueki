import Foundation

/// Reaches the server someone joined when they're away from home, straight from this device to theirs. remote/src/talk.rs does the connecting.
/// Only builds made after mobile/tools/remote.sh have it. In every other build the page hears that this app can't, so it never offers it.
enum Remote {
    #if REMOTE
    static let here = true
    #else
    static let here = false
    #endif
}

#if REMOTE
private import KakuekiRemote
import Security
import UIKit

extension Remote {
    private static let line = DispatchQueue(label: "app.kakueki.remote", qos: .userInitiated, attributes: .concurrent)
    /// Opening and closing wait for each other, and a request waits for both.
    @MainActor private static var last: Task<Void, Never>?

    /// Not in the backup: on another device it would be somebody else's permission.
    private static let folder: URL = {
        var at = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].folder("away")
        try? FileManager.default.createDirectory(at: at, withIntermediateDirectories: true)
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try? at.setResourceValues(values)
        return at
    }()

    private static func tell(_ what: String, _ more: [String: Any] = [:], body: Data = Data()) async -> ([String: Any], Data) {
        guard let head = try? JSONSerialization.data(withJSONObject: more.merging(["do": what, "dir": folder.path]) { $1 }) else { return ([:], Data()) }
        return await withCheckedContinuation { done in
            line.async {
                var size = 0
                let out = head.withUnsafeBytes { h in body.withUnsafeBytes { b in kakueki_remote(h.bindMemory(to: UInt8.self).baseAddress, h.count, b.bindMemory(to: UInt8.self).baseAddress, b.count, &size) } }
                let all = Data(bytes: out, count: size)
                kakueki_remote_free(out, size)
                guard let end = all.firstIndex(of: 10) else { return done.resume(returning: ([:], Data())) }
                let said = (try? JSONSerialization.jsonObject(with: all[..<end])) as? [String: Any]
                done.resume(returning: (said ?? [:], all[all.index(after: end)...]))
            }
        }
    }

    // This device's key never leaves it, not even in a backup.
    private static let item: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: "app.kakueki.remote", kSecAttrAccount as String: "key"]
    private static func key() async -> String? {
        var found: CFTypeRef?
        let status = SecItemCopyMatching(item.merging([kSecReturnData as String: true]) { $1 } as CFDictionary, &found)
        if status == errSecSuccess, let data = found as? Data { return String(data: data, encoding: .utf8) }
        guard status == errSecItemNotFound, let new = await tell("key").0["key"] as? String else { return nil } // locked, for example: a new key now would lose the old one
        let added = SecItemAdd(item.merging([kSecValueData as String: Data(new.utf8), kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly]) { $1 } as CFDictionary, nil)
        return added == errSecSuccess ? new : nil
    }

    @MainActor @discardableResult private static func next(_ work: @escaping () async -> Void) -> Task<Void, Never> {
        let before = last, now = Task { await before?.value; await work() }
        last = now
        return now
    }
    private static func connect() async {
        guard await tell("state").0["server"] is String, let key = await key() else { return }
        _ = await tell("open", ["key": key])
    }
    @MainActor static func open() { next { await connect() } }
    /// iOS stops an app's connections soon after it leaves the screen, so this says goodbye first.
    @MainActor static func close() {
        var id = UIBackgroundTaskIdentifier.invalid
        let end: @MainActor @Sendable () -> Void = { if id != .invalid { UIApplication.shared.endBackgroundTask(id); id = .invalid } }
        id = UIApplication.shared.beginBackgroundTask(expirationHandler: end)
        let closing = next { _ = await tell("close") }
        Task { await closing.value; end() }
    }

    /// { server } remembers one that has just approved this device, and null forgets it. Without either, it only says how things are.
    @MainActor static func answer(_ ask: [String: Any]) async -> [String: Any] {
        guard let key = await key(), let id = await tell("id", ["key": key]).0["id"] as? String else { return [:] }
        if let server = ask["server"] {
            var trouble: String?
            await next {
                if server is NSNull { _ = await tell("forget"); return }
                trouble = await tell("remember", ["server": server]).0["error"] as? String
                if trouble == nil { await connect() }
            }.value
            if let trouble { return ["error": trouble] }
        }
        return await tell("state").0.merging(["id": id, "name": UIDevice.current.name]) { $1 }
    }

    /// Nil if it was never sent, so the ordinary way is next.
    static func carry(_ url: String, _ request: URLRequest) async -> [String: Any]? {
        await last?.value
        guard let there = URL(string: url), let path = request.url?.path, let method = request.httpMethod else { return nil }
        var ask: [String: Any] = ["url": url, "method": method, "path": path, "wait": Int(request.timeoutInterval * 1000)]
        ask["cookie"] = request.value(forHTTPHeaderField: "Cookie")
        let (said, body) = await tell("ask", ask, body: request.httpBody ?? Data())
        if let failed = said["failed"] as? String { return failed == "away" ? nil : ["failed": failed] }
        guard let status = said["status"] as? Int else { return nil }
        let to = (said["location"] as? String).flatMap { URL(string: $0, relativeTo: there)?.absoluteString } ?? url
        return ["status": status, "url": to, "body": String(decoding: body, as: UTF8.self), "cookie": said["cookie"] ?? NSNull()]
    }
}
#else
extension Remote {
    @MainActor static func open() {}
    @MainActor static func close() {}
    @MainActor static func answer(_ ask: [String: Any]) async -> [String: Any] { [:] }
    static func carry(_ url: String, _ request: URLRequest) async -> [String: Any]? { nil }
}
#endif
