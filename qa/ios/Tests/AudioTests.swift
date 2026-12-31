import XCTest
import UIKit

final class AudioTests: XCTestCase {
    @MainActor func testSound() {
        let app = XCUIApplication()
        let web = app.webViews.firstMatch
        let report = app.staticTexts["audio-report"]
        func tap(_ label: String) -> Bool {
            let el = web.buttons.matching(NSPredicate(format: "label CONTAINS[c] %@", label)).firstMatch
            guard el.waitForExistence(timeout: 40) else {
                print("QA Missing \(label): \(web.debugDescription.prefix(1800))")
                XCTFail("Missing button \(label)")
                return false
            }
            el.tap()
            return true
        }
        func read(_ stage: String) -> [String] {
            Thread.sleep(forTimeInterval: 1.15)
            let value = report.label
            print("QA-RESULT \(stage) \(value)")
            return value.components(separatedBy: " ")
        }
        let builds = UIDevice.current.userInterfaceIdiom == .pad ? ["original", "merged", "fixed"] : ["fixed"]
        for build in builds {
            app.launchEnvironment["DECK_BUILD"] = build
            app.launch()
            defer { app.terminate() }
            guard tap("Settings") else { continue }
            let first = read(build + " settings")
            guard tap("EXIT") else { continue }
            _ = read(build + " exit")
            guard tap("Settings") else { continue }
            let repeatTap = read(build + " second-settings")
            guard tap("EXIT") else { continue }

            if build != "fixed" { continue }
            XCTAssertEqual(first.first, "running")
            XCTAssertEqual(first.last, "0")
            XCTAssertEqual(first.dropFirst().first, "1")
            XCTAssertGreaterThan(Int(first.dropFirst(2).first ?? "") ?? 0, 0)
            XCTAssertEqual(repeatTap.dropFirst().first, "3")
            guard tap("Settings"), tap("Test sound") else { continue }
            let sample = read("fixed test sound")
            XCTAssertEqual(sample.dropFirst().first, "7")
            guard tap("EXIT"), tap("Start reset") else { continue }
            Thread.sleep(forTimeInterval: 0.45)
            guard tap("START") else { continue }
            let round = read(build + " round")
            var hit = round
            for i in 1...4 {
                // A press in the 320 ms blank is intentionally ignored.
                guard tap("tap on green") else { break }
                hit = read(build + " game-tap")
                if hit.dropFirst().first != round.dropFirst().first { break }
                Thread.sleep(forTimeInterval: 0.14 * Double(i))
            }
            XCTAssertEqual(hit.last, "0")
            XCTAssertNotEqual(hit.dropFirst().first, round.dropFirst().first)
            XCUIDevice.shared.press(.home)
            Thread.sleep(forTimeInterval: 1)
            app.activate()
            guard tap("EXIT") else { continue }
            let resumed = read(build + " after-resume")
            XCTAssertEqual(resumed.first, "running")
            XCTAssertNotEqual(resumed.dropFirst().first, hit.dropFirst().first)
            XCUIDevice.shared.orientation = .landscapeLeft
            let landscape = read("fixed landscape")
            XCTAssertEqual(landscape.last, "0")
            XCUIDevice.shared.orientation = .portrait
        }
    }
}
