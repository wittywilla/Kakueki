import Foundation
import Network
import Testing
import UIKit
import UserNotifications
import WebKit
#if FULL
@testable import Kakueki
#else
@testable import KakuekiLite
#endif

/// A server that says what the test tells it to, on this computer only.
private final class FakeServer: @unchecked Sendable {
    private let listener = try! NWListener(using: .tcp, on: .any)
    private(set) var heads: [String] = []
    var url: String { "http://127.0.0.1:\(listener.port!.rawValue)/" }

    init(_ answer: @escaping @Sendable (_ head: String, _ body: Data) -> (head: String, body: Data)) async throws {
        listener.newConnectionHandler = { [weak self] line in
            line.start(queue: .main)
            func more(_ sofar: Data) {
                line.receive(minimumIncompleteLength: 1, maximumLength: 1 << 20) { data, _, ended, _ in
                    let all = sofar + (data ?? Data())
                    guard let gap = all.range(of: Data("\r\n\r\n".utf8)) else { if !ended { more(all) }; return }
                    let head = String(decoding: all[..<gap.lowerBound], as: UTF8.self), body = all[gap.upperBound...]
                    let length = head.lowercased().split(separator: "\r\n").first { $0.hasPrefix("content-length:") }.flatMap { Int($0.dropFirst(15).trimmingCharacters(in: .whitespaces)) } ?? 0
                    if body.count < length { return more(all) }
                    self?.heads.append(head)
                    let said = answer(head, Data(body))
                    line.send(content: Data("HTTP/1.1 \(said.head)\r\nContent-Length: \(said.body.count)\r\nConnection: close\r\n\r\n".utf8) + said.body, completion: .contentProcessed { _ in line.cancel() })
                }
            }
            more(Data())
        }
        listener.start(queue: .main)
        for _ in 0..<6000 where listener.port == nil || listener.port == .any || listener.state != .ready { try await Task.sleep(for: .milliseconds(10)) }
    }
    deinit { listener.cancel() }
}

@MainActor struct DeviceTests {
    @Test func remindersAreChecked() throws {
        let good = try #require(Reminders(["on": true, "time": "07:30", "days": [5, 0, 5]]))
        #expect(good.on && good.time == "07:30" && good.days == [0, 5])
        let triggers = good.requests(studied: nil).compactMap { $0.trigger as? UNCalendarNotificationTrigger }
        #expect(triggers.map(\.dateComponents.weekday) == [1, 6] && triggers.allSatisfy { $0.repeats && $0.dateComponents.hour == 7 && $0.dateComponents.minute == 30 && $0.dateComponents.timeZone == nil && $0.nextTriggerDate() != nil })
        #expect(Reminders(["on": true, "time": "23:59", "days": [0, 1, 2, 3, 4, 5, 6]])?.requests(studied: nil).count == 7)
        #expect(try #require(Reminders(["on": false])).requests().isEmpty)
        let odd: [Any?] = [nil, "on", [:] as [String: Any], ["on": 1, "time": "07:30", "days": [1]], ["on": "true"], ["on": true], ["on": true, "time": "7:30", "days": [1]], ["on": true, "time": "24:00", "days": [1]], ["on": true, "time": "07:30\n", "days": [1]],
                           ["on": true, "time": "07:30", "days": [] as [Int]], ["on": true, "time": "07:30", "days": [7]], ["on": true, "time": "07:30", "days": [-1]], ["on": true, "time": "07:30", "days": [1.5]], ["on": true, "time": "07:30", "days": ["1"]], ["on": true, "time": "07:30", "days": Array(repeating: 1, count: 1000)]]
        for (n, one) in odd.enumerated() { #expect(Reminders(one) == nil, "\(n)") }
    }

    /// Friday 1 January 2027, at noon here. The reminder that evening goes, and next Friday's stays.
    @Test func aDayThatsDoneHasNoReminder() throws {
        let calendar = Calendar(identifier: .gregorian), now = try #require(calendar.date(from: DateComponents(year: 2027, month: 1, day: 1, hour: 12)))
        let every = try #require(Reminders(["on": true, "time": "19:00", "days": [0, 1, 2, 3, 4, 5, 6]]))
        #expect(Reminders.name(of: now) == "2027-01-01")
        func dates(_ list: [UNNotificationRequest]) -> [UNCalendarNotificationTrigger] { list.compactMap { $0.trigger as? UNCalendarNotificationTrigger } }
        for other in [nil, "2026-12-31", "2027-01-02"] { #expect(dates(every.requests(now: now, studied: other)).filter(\.repeats).count == 7) }
        let done = every.requests(now: now, studied: "2027-01-01"), once = dates(done).filter { !$0.repeats }
        #expect(done.count == 58 && Set(done.map(\.identifier)).count == 58 && once.count == 52)
        #expect(!dates(done).contains { $0.repeats && $0.dateComponents.weekday == 6 })
        let first = try #require(Calendar.current.date(from: once[0].dateComponents)), last = try #require(Calendar.current.date(from: once[51].dateComponents))
        #expect(Reminders.name(of: first) == "2027-01-08" && calendar.component(.hour, from: first) == 19 && Reminders.name(of: last) == "2027-12-31")
        #expect(done.allSatisfy { $0.content.title == Reminders.words[$0.identifier.split(separator: "-")[1].first!.wholeNumberValue!].0 })
        // Not a day for reminders, so there's nothing to take out.
        #expect(try #require(Reminders(["on": true, "time": "19:00", "days": [1, 3]])).requests(now: now, studied: "2027-01-01").count == 2)
    }

    @Test func onlyARealDayCounts() async {
        for odd in [nil, 5, "today", "2027-1-1", "2027-02-30", "2027-13-01", "0000-01-01", "2027-01-01\n", "2001-01-01", "2999-01-01"] as [Any?] { #expect(await !Reminders.study(odd)) }
        let yesterday = Reminders.name(of: Date(timeIntervalSinceNow: -86400))
        #expect(await Reminders.study(yesterday)) // a page that's been open past midnight
        #expect(Reminders.studied != yesterday)
    }

    /// Loads a page from the app, or stands one in for a server's.
    private func page(_ server: Server) async throws -> (StationViewController, WKWebView) {
        let page = StationViewController(server: server)
        page.loadViewIfNeeded()
        let web = try #require(page.view.subviews.compactMap { $0 as? WKWebView }.first)
        if !server.isInside { web.loadSimulatedRequest(URLRequest(url: server.url), responseHTML: "<!DOCTYPE html><title>here</title><iframe srcdoc='<p>inside'></iframe>") }
        for _ in 0..<1200 where try await web.evaluateJavaScript("document.readyState === 'complete' && location.href.startsWith('\(server.url.absoluteString)')") as? Bool != true { try await Task.sleep(for: .milliseconds(50)) }
        return (page, web)
    }

    /// What a page's promise gives. Asked and then waited for, because WebKit's own way to wait needs a library that iOS 18 and earlier don't have when Xcode 26 builds this.
    private func answer(_ web: WKWebView, _ code: String) async throws -> Any? {
        _ = try await web.evaluateJavaScript("window.heard = null; (async () => { \(code) })().then(r => { window.heard = JSON.stringify([r ?? null]); }, e => { window.heard = JSON.stringify([String(e)]); }); 1")
        var text: String?
        for _ in 0..<600 where text == nil { try await Task.sleep(for: .milliseconds(50)); text = try await web.evaluateJavaScript("window.heard") as? String }
        return (try JSONSerialization.jsonObject(with: Data(#require(text).utf8)) as? [Any])?.first
    }

    @Test func aServersPageHasTheseFunctionsAndNoMore() async throws {
        let (_, web) = try await page(Server("https://kakueki.example.com/")!)
        #expect(try await web.evaluateJavaScript("Object.keys(kakuekiDevice).sort().join() + Object.isFrozen(kakuekiDevice)") as? String == "ask,openSettings,permissions,reminds,setReminders,studiedtrue")
        #expect(try await web.evaluateJavaScript("typeof frames[0].kakuekiDevice") as? String == "undefined")
        #expect(try await web.evaluateJavaScript("[typeof webkit.messageHandlers.\(Joining.name), typeof webkit.messageHandlers.\(StationViewController.saver)].join()") as? String == "undefined,undefined")
        let all = try await answer(web, "return kakuekiDevice.permissions()") as? [String: String]
        #expect(all?.keys.sorted() == ["camera", "localNetwork", "microphone", "notifications"] && all?["localNetwork"] == "unneeded" && all?["camera"] == "unneeded")
        // Each of these is refused, and none of them may ask the person anything.
        for bad in ["ask('contacts')", "ask(null)", "openSettings('wifi')", "setReminders({ on: true, time: '25:00', days: [1] })", "setReminders()", "studied('soon')"] {
            #expect(try await answer(web, "try { await kakuekiDevice.\(bad); return 'yes'; } catch (e) { return e.name; }") as? String == "TypeError", "\(bad)")
        }
        // A frame can reach the handler itself, and isn't listened to.
        #expect(try await answer(web, "try { await frames[0].webkit.messageHandlers.kakuekiDevice.postMessage({ what: 'permissions' }); return 'yes'; } catch { return 'no'; }") as? String == "no")
        #expect(try await answer(web, "return (await kakuekiDevice.setReminders({ on: false })).on") as? Bool == false)
    }

    @Test func theDemoHasNone() async throws {
        let (_, web) = try await page(.demo)
        #expect(try await web.evaluateJavaScript("typeof kakuekiDevice + typeof globalThis.webkit?.messageHandlers?.\(Device.name)") as? String == "undefinedundefined")
    }

    @Test func whatEachPlaceNeeds() async {
        let home = Device(server: Server("http://192.168.1.20:4649/")!)
        #expect(await home.state(.localNetwork) == .unknown)
        home.reached = true
        #expect(await home.state(.localNetwork) == .granted)
        #expect(await home.state(.microphone) == .unavailable)
        let inside = Device(server: .inside)
        #expect(await inside.state(.localNetwork) == .unneeded)
        inside.reached = false // someone tried to join a server at home
        #expect(await inside.state(.localNetwork) == .unknown)
        #expect(Device.state(.notDetermined as UNAuthorizationStatus) == .ask && Device.state(.denied as UNAuthorizationStatus) == .denied && Device.state(.provisional as UNAuthorizationStatus) == .granted)
    }

    @Test func onlyWhatJoiningNeedsIsCarried() {
        let good: [String: Any] = ["url": "https://a.example/", "method": "POST", "path": "/api/login", "body": "{}", "cookie": "kakueki_443=ab12"]
        #expect(Joining.request(good)?.1.url?.absoluteString == "https://a.example/api/login")
        for path in ["/api/report", "/api/stamps/picture"] { #expect(Joining.request(good.merging(["path": path]) { $1 }) != nil, "\(path)") }
        #expect(Joining.request(["url": "https://a.example/", "method": "GET", "path": "/api/reports/mine"]) != nil)
        let odd: [(String, Any)] = [("path", "/api/admin/report"), ("path", "/api/reports/mine"), ("url", "http://a.example/"), ("url", "file:///etc/hosts"), ("path", "/api/admin"), ("path", "/api/join/ticket"), ("path", "/api/login/../admin"), ("path", "//b.example/api/login"), ("method", "DELETE"), ("method", "GET"), ("cookie", "other=1"), ("cookie", "kakueki_443=ab\r\nX: 1"), ("cookie", "kakueki_443=ab\n")]
        for (key, value) in odd { #expect(Joining.request(good.merging([key: value]) { $1 }) == nil, "\(key) \(value)") }
    }

    @Test(.timeLimit(.minutes(2))) func carriesARequest() async throws {
        let big = 30_000_000
        let fake = try await FakeServer { head, body in
            switch head.split(separator: " ")[1] {
            case "/api/sync": ("200 OK\r\nSet-Cookie: other=1; Path=/\r\nSet-Cookie: kakueki_4649=00ff; HttpOnly; SameSite=Lax; Path=/; Max-Age=9", body)
            case "/api/controls": ("302 Found\r\nLocation: http://localhost:9/api/controls", Data())
            case "/api/export": ("200 OK", Data(repeating: 97, count: big))
            case "/api/join": ("200 OK", Data(repeating: 97, count: Joining.most + 1))
            default: ("404 Not Found", Data("{}".utf8))
            }
        }
        func call(_ path: String, _ more: [String: Any] = [:]) async -> [String: Any] { await Joining.carry(["url": fake.url, "method": "GET", "path": path, "body": NSNull(), "cookie": NSNull()].merging(more) { $1 }) }
        let login = await call("/api/sync", ["method": "POST", "body": "{\"name\":\"ねこ\"}", "cookie": "kakueki_4649=aa"])
        #expect(login["status"] as? Int == 200 && login["body"] as? String == "{\"name\":\"ねこ\"}" && login["cookie"] as? String == "kakueki_4649=00ff")
        #expect(fake.heads.last?.contains("Cookie: kakueki_4649=aa") == true)
        let status = await call("/api/status")
        #expect(status["status"] as? Int == 404 && status["cookie"] is NSNull)
        #expect(fake.heads.last?.lowercased().contains("cookie:") == false) // nothing was kept
        let moved = await call("/api/controls") // not followed
        #expect(moved["status"] as? Int == 302 && moved["url"] as? String == "http://localhost:9/api/controls")
        #expect(status["url"] as? String == fake.url)
        #expect((await call("/api/export")["body"] as? String)?.utf8.count == big)
        #expect(await call("/api/join")["failed"] as? String == "other")
        #expect(await Joining.carry(["url": "http://127.0.0.1:9/", "method": "GET", "path": "/api/status"])["failed"] as? String == "refused")
        #if FULL
        // The same from the page, at the largest size there and back.
        let (kept, web) = try await page(.inside)
        defer { withExtendedLifetime(kept) {} } // WebKit doesn't hold on to it
        let there = try await answer(web, "const body = '\"' + 'a'.repeat(\(big)) + '\"', r = await webkit.messageHandlers.\(Joining.name).postMessage({ what: 'call', url: '\(fake.url)', method: 'POST', path: '/api/sync', body, cookie: null }); return r.status === 200 && r.body === body;")
        #expect(there as? Bool == true)
        // Loading our own page proves nothing about the network. A server at home that answered does.
        let (fresh, other) = try await page(.inside)
        defer { withExtendedLifetime(fresh) {} }
        let network = "return (await kakuekiDevice.permissions()).localNetwork"
        #expect(try await answer(other, network) as? String == "unneeded")
        #expect(try await answer(web, network) as? String == "granted")
        let can = try await answer(web, "return typeof (await webkit.messageHandlers.\(Joining.name).postMessage({ what: 'can' })).camera")
        #expect(can as? String == "boolean")
        #endif
    }
}
