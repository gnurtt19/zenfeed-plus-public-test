# ZenFeed Plus 1.4.2 · Bản thử nghiệm công khai

ZenFeed Plus giúp ẩn bài được tài trợ, nhóm và trang được gợi ý trên Bảng tin Facebook. Bạn có thể bật hoặc tắt từng bộ lọc. Tiện ích xử lý dữ liệu ngay trong trình duyệt.

**[Tải bản thử cho Windows và macOS](https://github.com/gnurtt19/zenfeed-plus-public-test/releases/download/v1.4.2-public-test.1/zenfeed-plus-1.4.2-public-test-vi.zip)** · [Báo lỗi bằng tiếng Việt](https://github.com/gnurtt19/zenfeed-plus-public-test/issues/new) · [English](#english)

## Cài trên Microsoft Edge

1. Tải tệp ZIP ở trên và giải nén vào một thư mục bạn muốn giữ lâu dài.
2. Nhập `edge://extensions` vào thanh địa chỉ. Bật **Chế độ nhà phát triển (Developer mode)**.
3. Chọn **Load unpacked** (tải tiện ích đã giải nén), rồi chọn thư mục có tệp `manifest.json`. Nếu bạn tải mã nguồn từ GitHub, hãy chọn thư mục `extension`.
4. Tải lại Bảng tin Facebook. Mở ZenFeed Plus từ biểu tượng tiện ích trên thanh công cụ. Nếu giao diện đang hiện tiếng Anh, mở **Language** và chọn **Tiếng Việt**.

Trên Chrome, làm tương tự tại `chrome://extensions`. Khi cập nhật bản đã cài, hãy dùng lại đúng thư mục cũ, nhấn nút tải lại trên thẻ ZenFeed Plus rồi tải lại Facebook.

## Dùng thử và báo lỗi

Số trên biểu tượng ZenFeed Plus cho biết **số thẻ đã quét**. Để xem số bài đã ẩn, hãy mở bảng thống kê của tiện ích.

Khi dùng thử, hãy để ý quảng cáo đầu tiên sau khi tải lại, mục nhóm hoặc trang gợi ý, và bài của bạn bè có bị ẩn nhầm hay không. Nếu thấy lỗi, hãy ghi hệ điều hành, phiên bản Edge, điều bạn nhìn thấy và điều bạn mong đợi. Bạn có thể dùng mục **Gỡ lỗi và báo cáo** để xuất chẩn đoán ngay trên máy. [Hướng dẫn báo lỗi bằng tiếng Việt](extension/docs/tester-guide.md)

## Tình trạng kiểm thử

- **Windows:** Trên Edge 158.0.4370.45, cả 15 ca kiểm thử cấu trúc trang và 8 ca kiểm thử quy tắc đều đạt. Một số lần cuộn vẫn có khung hình chậm hơn 50 mili giây.
- **macOS:** Chưa kiểm thử trên máy Mac thật. Người dùng Edge trên Mac có thể dùng cùng gói ZIP và gửi kết quả. Chrome cũng cần thêm người thử.
- **Bộ lọc:** Phiên bản 1.4.1, gồm 9 quy tắc đang bật. Hiệu quả trên quảng cáo đầu Bảng tin, nhóm gợi ý và trang gợi ý vẫn cần thêm mẫu thực tế.

## Chạy kiểm thử trên máy

Dùng Node.js 18 trở lên để chạy `node --test tests/rules.test.cjs`. Để thử trong Edge, chạy `python tests/run-edge.py` trên Windows hoặc `python3 tests/run-edge.py` trên macOS.

## English

### ZenFeed Plus 1.4.2 public test

A local Manifest V3 extension for the Facebook desktop home feed. The same package runs in Chromium-based browsers on Windows and macOS. Microsoft Edge on Windows has been exercised on a signed-in feed. macOS testing is open. Safari is outside this release.

## Try the extension

1. Download **zenfeed-plus-1.4.2-public-test.zip** from the GitHub prerelease and extract it to a folder you plan to keep.
2. In Microsoft Edge, open `edge://extensions`. In Google Chrome, open `chrome://extensions`.
3. Enable **Developer mode**, select **Load unpacked**, then select the extracted folder containing `manifest.json`. For a source checkout, select the `extension` folder.
4. Refresh Facebook and open ZenFeed Plus. The badge counts scanned cards. The popup shows filtering statistics and individual switches.

To update an existing unpacked installation, use the same installation folder, reload the extension and refresh Facebook.

## What to test

Check the first Sponsored post after a reload, suggested Groups and Pages, ordinary posts that should stay visible, scrolling, and switching individual filters off and back on. Report the OS, browser version, extension version and whether each case passed, failed or was not seen. Public issues are visible to everyone. Share only sanitized observations.

## Release status

- Manifest version 1.4.2, bundled rules version 1.4.1, nine enabled rules.
- Windows Edge 158.0.4370.45: 15 DOM regression checks and eight rule tests passed. Popup statistics and badge agreed. All seven settings controls passed. A live reload/scroll sample recorded no blocked application script or GraphQL request.
- Live effectiveness on the first Sponsored card and suggested Groups and Pages still needs confirmed examples. Scrolling occasionally exceeded 50 ms per frame.
- macOS: not tested. Edge and Chrome testers can use the same archive. Chrome-specific behavior also needs verification.

Filtering runs locally with extension storage and access to Facebook's desktop hosts. The extension provides English and Vietnamese controls. The [tester guide](extension/docs/tester-guide.md) describes the optional local diagnostics.

## Regression tests

Run `node --test tests/rules.test.cjs` with Node.js 18 or newer.
Run `python tests/run-edge.py` (or `python3 tests/run-edge.py` on macOS) for the synthetic Edge DOM checks. Set `ZENFEED_BROWSER` to override the browser executable.
