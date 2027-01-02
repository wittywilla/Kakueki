import AVFoundation
import UIKit
import UserNotifications
import WebKit

/// `window.kakuekiDevice`: everything a Kakueki page may ask of this device. Only the app's own page and the connected server's page have it, and the demo doesn't. A server could be anyone's, so nothing it sends is trusted. client/permissions.js is the other side.
final class Device: NSObject, WKScriptMessageHandlerWithReply {
    static let name = "kakuekiDevice"
    static let script = """
        (() => {
          const ask = (what, more) => webkit.messageHandlers.\(name).postMessage({ what, ...more }).catch(e => { throw new TypeError(e?.message ?? e); });
          Object.defineProperty(window, '\(name)', { value: Object.freeze({ permissions: () => ask('permissions'), ask: name => ask('ask', { name }), openSettings: name => ask('openSettings', { name }), setReminders: reminders => ask('setReminders', { reminders }), studied: day => ask('studied', { day }), reminds: 'always' }) });
        })();
        """
    private let server: Server
    /// Whether the server at home answered last time, or nil if nobody has tried. iOS doesn't say whether the local network is allowed, so an answer is the only proof.
    var reached: Bool?

    init(server: Server) { self.server = server }

    func add(to settings: WKUserContentController) {
        settings.addScriptMessageHandler(self, contentWorld: .page, name: Self.name)
        settings.addUserScript(WKUserScript(source: Self.script, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) async -> (Any?, String?) {
        let from = message.frameInfo.securityOrigin
        guard message.frameInfo.isMainFrame, server.owns(scheme: from.protocol, host: from.host, port: from.port), let ask = message.body as? [String: Any] else { return (nil, "not allowed") }
        switch ask["what"] as? String {
        case "permissions":
            var all: [String: String] = [:]
            for permission in Permission.allCases { all[permission.rawValue] = await state(permission).rawValue }
            return (all, nil)
        case "ask":
            guard let permission = (ask["name"] as? String).flatMap(Permission.init) else { return (nil, "unknown permission") }
            return (await request(permission).rawValue, nil)
        case "openSettings":
            guard let permission = (ask["name"] as? String).flatMap(Permission.init) else { return (nil, "unknown permission") }
            return (await Self.openSettings(permission), nil)
        case "setReminders":
            guard let wanted = Reminders(ask["reminders"]) else { return (nil, "unclear reminders") }
            return (await wanted.set().answer, nil)
        case "studied": return await Reminders.study(ask["day"]) ? (nil, nil) : (nil, "unclear day")
        default: return (nil, "unknown question")
        }
    }

    enum Permission: String, CaseIterable { case notifications, microphone, localNetwork, camera }
    enum State: String { case granted, ask, denied, unknown, unneeded, unavailable }

    func state(_ permission: Permission) async -> State {
        switch permission {
        case .notifications: Self.state(await UNUserNotificationCenter.current().notificationSettings().authorizationStatus)
        // Pages can only record over https, or from inside the app.
        case .microphone: server.url.scheme == "http" ? .unavailable : Self.state(AVCaptureDevice.authorizationStatus(for: .audio))
        // Only for a server's code, and a server's own page has no use for that.
        case .camera: !server.isInside ? .unneeded : AVCaptureDevice.default(for: .video) == nil ? .unavailable : Self.state(AVCaptureDevice.authorizationStatus(for: .video))
        case .localNetwork: server.isInside && reached == nil || !server.isInside && !Server.isHome(server.url.host ?? "") ? .unneeded : reached == true ? .granted : .unknown
        }
    }

    /// iOS asks once. After that, this only says what the answer is now.
    private func request(_ permission: Permission) async -> State {
        guard [.ask, .denied].contains(await state(permission)) else { return await state(permission) }
        switch permission {
        case .notifications: _ = try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound])
        case .microphone: _ = await AVCaptureDevice.requestAccess(for: .audio)
        case .camera: _ = await AVCaptureDevice.requestAccess(for: .video)
        case .localNetwork: break // iOS asks by itself when someone connects to a server at home
        }
        return await state(permission)
    }

    static func state(_ status: UNAuthorizationStatus) -> State { status == .notDetermined ? .ask : status == .denied ? .denied : .granted }
    static func state(_ status: AVAuthorizationStatus) -> State {
        switch status { case .notDetermined: .ask; case .authorized: .granted; case .restricted: .unavailable; default: .denied }
    }

    private static func openSettings(_ permission: Permission) async -> Bool {
        var place = UIApplication.openSettingsURLString
        if #available(iOS 16, *), permission == .notifications { place = UIApplication.openNotificationSettingsURLString }
        return await UIApplication.shared.open(URL(string: place)!)
    }
}

/// Lesson reminders. iOS keeps them through restarts and updates, and follows the device's own time zone. They're made here, so there's no push service. Pressing one only brings the app to the front.
struct Reminders: Equatable {
    var on: Bool
    let time: String, days: [Int] // 24-hour "HH:MM", and 0 to 6 with Sunday as 0

    // Ours alone, because a page can come from anyone's server. One for each day of the week, from Sunday.
    static let words = [
        ("Mike saved you a seat", "It's by the window. There's some Japanese ready when you are."),
        ("A very short train is waiting", "A few minutes of Japanese, if you fancy it."),
        ("Mike has been practising his にゃあ", "Yours might be better. Shall we do a little Japanese?"),
        ("Tea, then Japanese?", "Or Japanese, then tea. Mike isn't fussy."),
        ("Your stop is coming up", "There's a little Japanese ready for you."),
        ("Mike found a good word", "He'd like to show you."),
        ("No rush today", "The train's here if you'd like a little Japanese."),
    ]

    /// From a page. Nil if anything about it is odd.
    init?(_ sent: Any?) {
        guard let sent = sent as? [String: Any], let on = sent["on"] as? NSNumber, CFGetTypeID(on) == CFBooleanGetTypeID() else { return nil }
        self.on = on.boolValue
        let time = sent["time"] as? String ?? "", days = sent["days"] as? [Int] ?? []
        let good = time.range(of: "^([01][0-9]|2[0-3]):[0-5][0-9]\\z", options: .regularExpression) != nil && !days.isEmpty && days.count <= 7 && days.allSatisfy { (0...6).contains($0) }
        guard good || !self.on else { return nil }
        self.time = good ? time : ""
        self.days = good ? Set(days).sorted() : []
    }

    var answer: [String: Any] { ["on": on, "time": time, "days": days] }

    /// One for each day of the week, every week. iOS can't leave out a single one, so if today is done, its weekday gets a year of dates instead, from next week on. The page sets everything again when it next opens. Never more than the 64 that iOS keeps.
    func requests(now: Date = Date(), studied: String? = Self.studied) -> [UNNotificationRequest] {
        guard on else { return [] }
        let clock = time.split(separator: ":").compactMap { Int($0) }, calendar = Calendar.current, today = calendar.component(.weekday, from: now) - 1
        func request(_ day: Int, _ name: String, _ date: DateComponents, repeats: Bool) -> UNNotificationRequest {
            let content = UNMutableNotificationContent()
            (content.title, content.body) = Self.words[day]
            content.sound = .default
            #if DEBUG
            if UserDefaults.standard.bool(forKey: "quiet") { content.sound = nil } // as in StationViewController
            #endif
            // No time zone here, so 8 in the morning stays 8 in the morning wherever the person goes.
            var when = date
            (when.hour, when.minute) = (clock[0], clock[1])
            return UNNotificationRequest(identifier: name, content: content, trigger: UNCalendarNotificationTrigger(dateMatching: when, repeats: repeats))
        }
        return days.flatMap { day in
            guard day == today, studied == Self.name(of: now) else { return [request(day, "lesson-\(day)", DateComponents(weekday: day + 1), repeats: true)] }
            return (1...52).compactMap { week in
                calendar.date(byAdding: .day, value: 7 * week, to: now).map { request(day, "lesson-\(day)-\(week)", calendar.dateComponents([.era, .year, .month, .day], from: $0), repeats: false) }
            }
        }
    }

    /// Sets exactly these, in place of any before. What comes back is what was really set.
    @MainActor func set() async -> Reminders { await Self.next { await self.put() } ?? off }

    private var off: Reminders { var same = self; same.on = false; return same }

    @MainActor private func put() async -> Reminders {
        Self.forget()
        let centre = UNUserNotificationCenter.current()
        guard on, Device.state(await centre.notificationSettings().authorizationStatus) == .granted else { return off }
        do { for request in requests() { try await centre.add(request) } } catch { Self.forget(); return off }
        UserDefaults.standard.set(answer, forKey: "reminders")
        return self
    }

    @MainActor private static var last: Task<Void, Never>?, turn = 0
    /// One at a time, in the order asked. Nil if the server was changed meanwhile, because then it's no longer wanted.
    @MainActor private static func next<T: Sendable>(_ work: @escaping @MainActor () async -> T) async -> T? {
        let before = last, mine = turn, job = Task { @MainActor () -> T? in
            await before?.value
            guard mine == turn else { return nil }
            let done = await work()
            if mine != turn { forget() }
            return mine == turn ? done : nil
        }
        last = Task { _ = await job.value }
        return await job.value
    }

    /// For good, whatever is still on its way.
    @MainActor static func clear() { turn += 1; forget() }

    @MainActor private static func forget() {
        UserDefaults.standard.removeObject(forKey: "reminders")
        UNUserNotificationCenter.current().removeAllPendingNotificationRequests() // the app makes no others
        UNUserNotificationCenter.current().removeAllDeliveredNotifications()
    }

    // MARK: Days that are done

    static var studied: String? { UserDefaults.standard.string(forKey: "studied") }

    /// The date as a page writes it, "2027-01-01", whatever calendar the device uses.
    static func name(of date: Date) -> String {
        let parts = Calendar(identifier: .gregorian).dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", parts.year!, parts.month!, parts.day!)
    }

    /// False if it isn't a date. Only today matters: any other day's reminder has been and gone, or is still to come.
    @MainActor static func study(_ day: Any?) async -> Bool {
        guard let day = day as? String, day.range(of: "^[0-9]{4}-[0-9]{2}-[0-9]{2}\\z", options: .regularExpression) != nil else { return false }
        let parts = day.split(separator: "-").compactMap { Int($0) }
        guard parts[0] > 0, DateComponents(calendar: Calendar(identifier: .gregorian), year: parts[0], month: parts[1], day: parts[2]).isValidDate else { return false }
        guard [-1.0, 0, 1].contains(where: { day == name(of: Date(timeIntervalSinceNow: $0 * 86400)) }) else { return false }
        guard day == name(of: Date()), day != studied else { return true }
        UserDefaults.standard.set(day, forKey: "studied")
        await next { if let now = Reminders(UserDefaults.standard.dictionary(forKey: "reminders")) { _ = await now.put() } }
        return true
    }
}
