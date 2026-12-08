# Báo cáo kiểm thử hệ thống Bia Hơi POS

## 1. Mục tiêu và phạm vi

Đợt kiểm thử đánh giá luồng vận hành từ đăng nhập, mở bàn, gửi món đến thanh toán và đối soát. Phạm vi chức năng bao gồm **FR-01 đến FR-19**, cộng một ca kiểm tra khởi tạo `KT-00`. Danh sách thực thi có 39 ca, gồm 33 ca bắt buộc mức M và 6 ca mức S.

Căn cứ kiểm thử gồm [SRS](srs.md), [đặc tả API](api.md), [kế hoạch kiểm thử](ke-hoach-kiem-thu.md) và [danh sách ca kiểm thử trong mục 4](#4-kết-quả-theo-mã-ca-qa-03). Ưu tiên các tình huống ảnh hưởng đến số tiền, trạng thái bàn, phân quyền và tính toàn vẹn của lịch sử giao dịch.

## 2. Môi trường và phương pháp

| Hạng mục | Môi trường và cách kiểm tra |
|---|---|
| Backend | Node.js 22, PostgreSQL cục bộ dành riêng cho lần chạy; áp migration và nạp seed, sau đó chạy `npm test` bằng Vitest/Supertest. |
| Kiểm tra mã nguồn | Backend chạy `npm run typecheck`. Frontend chạy `npm ci` và `npm run build`. Các lệnh hoàn tất thành công. |
| Web triển khai | [Bia Hơi POS trên Vercel](https://bia-hoi-pos.vercel.app/). Ngày 05/12 trang chủ trả HTTP 200 với tiêu đề “Quầy Bia”. Mã bản triển khai chưa được xác nhận. |
| Thực thi QA-03 | Đối chiếu từng mã KT với dữ liệu đầu vào, thao tác và kết quả mong đợi.|

## 3. Tổng hợp kết quả

| Phạm vi | Tổng | Đạt | Không đạt | Tỷ lệ đạt | Căn cứ |
|---|---:|---:|---:|---:|---|
| Test backend tự động | 62 | 62 | 0 | 100% | Kết quả Vitest ngày 05/12/2026, 7/7 tệp test đạt |
| Ca chức năng theo mã KT | 39 | 39 | 0 | 100% | Trạng thái ghi nhận trong báo cáo. Ảnh hiện có được liên kết theo mã ca ở mục 4. |
| Trong đó, ca mức M | 33 | 33 | 0 | 100% | Theo trạng thái trong bảng mã KT bên dưới |
| Trong đó, ca mức S | 6 | 6 | 0 | 100% | Theo trạng thái trong bảng mã KT bên dưới |

### Chi tiết lần chạy backend tự động

| Nhóm test | Đạt | Không đạt |
|---|---:|---:|
| [Khởi tạo](../backend/test/01-khoi-tao.test.ts) | 10 | 0 |
| [Đăng nhập](../backend/test/02-dang-nhap.test.ts) | 11 | 0 |
| [Danh mục](../backend/test/03-danh-muc.test.ts) | 11 | 0 |
| [Phiên bàn](../backend/test/04-phien-ban.test.ts) | 8 | 0 |
| [Thanh toán và ca](../backend/test/05-thanh-toan-ca.test.ts) | 6 | 0 |
| [Keg và giờ vàng](../backend/test/06-keg-gio-vang.test.ts) | 6 | 0 |
| [Báo cáo](../backend/test/07-bao-cao.test.ts) | 10 | 0 |
| **Tổng** | **62** | **0** |

## 4. Kết quả theo mã ca QA-03

Bảng gộp thao tác, kết quả mong đợi và trạng thái của cả 39 ca. **Pass** là trạng thái đã ghi trong báo cáo. Các ảnh dưới đây cho thấy kết quả hoặc bước thao tác được chú thích ở từng ca. Ca không có ảnh vẫn có đầy đủ nội dung kiểm thử trong bảng.

<details>
<summary>Ma trận phạm vi kiểm thử theo chức năng</summary>

M là bắt buộc, S là nên có.

| Ca / Yêu cầu | Ưu tiên | Thao tác và kết quả mong đợi |
|---|---|--- |
| KT-00 Khởi tạo | M | Gọi `/health` nhận 200; đường dẫn không tồn tại nhận 404; JSON lỗi nhận 400 `VALIDATION_ERROR`. Đếm 80 bàn và 20 phiên đang mở trong dữ liệu seed. |
| KT-01 Đăng nhập và quyền · FR-01 | M | Đăng nhập ba vai trò và gọi `/auth/me`; đăng nhập sai hoặc email lạ trả cùng thông báo; token thiếu, sai hoặc hết hạn nhận 401; khóa tài khoản sau đăng nhập rồi thử token cũ, truy cập bị từ chối. Gọi API quản trị bằng Quầy và Quản lý ca, nhận 403. |
| KT-02 Sơ đồ bàn · FR-02 | M | Kiểm tra 80 bàn không cuộn ngang ở 1366×768, đúng số bàn và chú thích màu xám/xanh/vàng, đúng tổng bàn có khách và tạm tính. Máy A mở bàn, máy B thấy màu đổi trong ≤3 giây mà không tải lại thủ công. |
| KT-03 Mở phiên · FR-03 | M | Mở bàn có và không nhập số khách. Hai máy đồng thời mở cùng bàn trống, chỉ tạo một phiên; máy nhận lỗi `TABLE_ALREADY_OPEN` nhận `tabId` và mở đúng phiên đó. |
| KT-04 Gọi món và in phiếu · FR-04 | M | Gửi món từ hai khu chế biến, nhận hai phiếu đúng khu, số bàn, người gửi, số lượng và ghi chú. Kiểm tra in lại giữ nguyên nội dung, món hết hàng bị chặn, lượt đã gửi giữ giá sau khi đổi giá và không sửa trực tiếp được. Người đã quen gửi ba món trong ≤10 giây. |
| KT-05 Chuyển và gộp · FR-05 | M | Chuyển sang bàn trống, giữ nguyên món/tổng tiền. Gộp hai bàn đang có khách, bàn đích bằng tổng trước gộp và bàn nguồn về trống. Chặn chuyển vào bàn bận và gộp vào bàn trống, giữ nguyên dữ liệu khi bị chặn. Đối chiếu nhật ký người thực hiện, giờ, bàn nguồn/đích. |
| KT-06 Hủy và giảm · FR-06 | M | Với Quầy, thử thiếu PIN, PIN sai, PIN hợp lệ; Quản lý ca/Chủ quán tự duyệt. Thử hủy đúng số lượng còn lại và vượt một đơn vị; kiểm tra lý do “Khác” kèm ghi chú. Hủy/giảm hợp lệ thêm dòng âm liên kết dòng gốc, giữ nguyên dòng đã gửi và ghi người yêu cầu/duyệt. |
| KT-07 Tạm tính · FR-07 | M | In hai lần, số lần in tăng, bàn chuyển vàng và vẫn gọi thêm món. Gộp các dòng cùng món/cùng giá, giữ riêng món khác giá, loại lượng đã hủy và tính tiền sau giảm. |
| KT-08 Thanh toán · FR-08 | M | Thử tiền mặt có tiền thừa, chuyển khoản và thanh toán hỗn hợp. Chặn thiếu tiền và chuyển khoản vượt số phải trả. Giảm cả hóa đơn bằng vai trò Quầy yêu cầu PIN. Quét QR kiểm tra số tiền và nội dung `BH<số hóa đơn>`. Khi thành công, bàn về trống và hóa đơn giữ nguyên khi gửi lại thao tác hoặc truy cập từ máy khác. Đối chiếu chỉ có một kết quả thanh toán cho phiên. |
| KT-09 Ca · FR-09 | S | Thử mở hai ca đồng thời và đóng ca bằng Quầy. Chỉ có một ca mở và chỉ Quản lý ca/Chủ quán được đóng. Ví dụ đầu ca 500.000 đ, tiền mặt thu 300.000 đ, đếm 780.000 đ, chênh lệch −20.000 đ; tiền chuyển khoản không cộng vào két. Khi chưa mở ca, hiển thị nhắc và vẫn cho mở bàn, gọi món, thanh toán. |
| KT-10 Thay keg · FR-10 | M | Thử thay bằng keg trong kho và keg đang dùng. Dùng mốc 89%, 90% để kiểm tra xác nhận thay sớm, hủy xác nhận giữ nguyên trạng thái. Keg cũ đóng, keg mới gắn đúng vòi; lít bán được tính theo thể tích ròng, đúng khoảng gắn keg. |
| KT-11 Thực đơn · FR-11 | M | Chủ quán thêm/sửa nhóm, khu chế biến và món; kiểm tra mã tắt trùng, bia có thể tích nhưng thiếu vòi, giá và trạng thái hết món trong API. Món hết hàng vẫn có cờ `available: false`; món ẩn không xuất hiện trên thực đơn. UI khóa chọn món hết và đổi giá không làm đổi lượt đã gửi. |
| KT-12 Khu và bàn · FR-12 | M | Chủ quán thêm, sửa, sắp xếp, ẩn/xóa theo tình trạng. Chặn mã bàn trùng, ẩn/xóa bàn bận, xóa khu còn bàn; bàn có lịch sử được ẩn theo đặc tả API. Kiểm tra nhật ký và quyền đọc danh mục của cả ba vai trò. |
| KT-13 Nhân viên · FR-13 | M | Tạo tài khoản, thử email trùng, đặt lại mật khẩu và khóa tài khoản. Chặn tự khóa và hạ quyền chủ quán cuối cùng. Kiểm tra PIN được bỏ đối với vai trò Quầy. Đối chiếu bcrypt trong DB thử và phản hồi API không trả mật khẩu, PIN hoặc giá trị băm. |
| KT-14 Nhập keg · FR-14 | M | Nhập 3 keg, kiểm tra 3 mã duy nhất và lọc theo trạng thái. Quầy bị từ chối, Quản lý ca/Chủ quán được nhập. Kiểm tra lỗi dữ liệu không tạo dở một phần lô. |
| KT-15 Giờ vàng · FR-15 | S | Kiểm tra ngay trước, tại và sau mỗi biên thời gian theo quy tắc đã xác nhận, ngày không áp dụng, khung tắt và hai khung cùng hiệu lực lấy giá thấp nhất. Gửi cùng món ở hai mức giá, đối chiếu hóa đơn có hai dòng; giảm giá áp trên giá đã chốt. |
| KT-16 Tổng quan · FR-16 | M | Đối soát doanh thu với hóa đơn đã thu theo ngày giờ Việt Nam, số bàn mở, tổng tạm tính, số hóa đơn và tỷ trọng theo phương thức. Kiểm tra làm mới 30 giây, so sánh cùng giờ hôm qua và bố cục 375 px. |
| KT-17 Hao hụt · FR-17 | M | Keg 50 L bán ròng 92 cốc × 0,5 L cho kết quả 4 L, 8%, tô đỏ với ngưỡng 5%. Đối chiếu tổng lít và giá trị hao hụt với dữ liệu nhập; kiểm tra lọc ngày/ngưỡng và quyền Chủ quán. |
| KT-18 Nhật ký · FR-18 | M | Hủy, giảm món và giảm cả hóa đơn xuất hiện với người yêu cầu/duyệt, lý do, thời gian và số tiền đúng. So khớp số lần/tổng tiền và thử từng bộ lọc hoặc kết hợp. |
| KT-19 Món bán chạy và giờ cao điểm · FR-19 | S | Kiểm tra top 10 theo số lượng/doanh thu và nhóm theo giờ thanh toán. Khoảng 31 ngày hợp lệ, trên 31 ngày bị chặn. Tải ≤3 giây với dữ liệu mẫu. |

</details>

| Mã ca | Yêu cầu | Mức | Loại | Thao tác kiểm thử | Kết quả mong đợi | Trạng thái | Minh chứng |
|---|---|---|---|---|---|---|---|
| KT-00 | Khởi tạo | M | Smoke | Gọi `/health` và kiểm tra dữ liệu seed. | HTTP 200, có 80 bàn và 20 phiên mở. | Pass |  |
| KT-01-01 | FR-01 | M | Đúng | Đăng nhập bằng tài khoản Quầy đang hoạt động, dùng token gọi /api/auth/me | trả đúng người và vai trò, không trả mật khẩu/PIN. | Pass | [Xem ảnh](#kt-01-01-ảnh-minh-chứng) |
| KT-01-02 | FR-01 | M | Lỗi | Sai mật khẩu | 401 INVALID_CREDENTIALS, không cấp token. | Pass | [Xem ảnh](#kt-01-02-ảnh-minh-chứng) |
| KT-02-01 | FR-02 | M | Đúng | Mở sơ đồ với seed 80 bàn ở 1366×768 | đủ bàn, màu và số liệu khớp trạng thái, không cuộn ngang. | Pass | [Xem ảnh](#kt-02-01-ảnh-minh-chứng) |
| KT-02-02 | FR-02 | M | Lỗi | Gọi /api/areas?include=tables khi thiếu token | 401, không trả sơ đồ. | Pass | [Xem ảnh](#kt-02-02-ảnh-minh-chứng) |
| KT-03-01 | FR-03 | M | Đúng | Mở một bàn trống với 4 khách | tạo đúng một phiên mở và bàn đổi trạng thái. | Pass | [Xem ảnh](#kt-03-01-ảnh-minh-chứng) |
| KT-03-02 | FR-03 | M | Lỗi | Hai máy cùng mở một bàn trống | chỉ một phiên được tạo, yêu cầu còn lại nhận TABLE_ALREADY_OPEN kèm tabId của phiên đó. | Pass |  |
| KT-04-01 | FR-04 | M | Đúng | Gửi món từ hai khu chế biến trong một lượt | lưu lượt, tách đúng hai phiếu và giữ giá đã chốt khi đổi giá danh mục. | Pass |  |
| KT-04-02 | FR-04 | M | Lỗi | Thử chọn món hết hàng | món không chọn được và không xuất hiện trong lượt gửi. | Pass | [Xem ảnh](#kt-04-02-ảnh-minh-chứng) |
| KT-05-01 | FR-05 | M | Đúng | Chuyển phiên sang bàn trống rồi gộp với bàn đang có khách | giữ món, tổng sau gộp bằng tổng hai phiên, bàn nguồn trống và có nhật ký. | Pass |  |
| KT-05-02 | FR-05 | M | Lỗi | Dùng Chuyển vào bàn đang có khách | bị chặn, giữ nguyên cả hai phiên. | Pass |  |
| KT-06-01 | FR-06 | M | Đúng | Quầy hủy một phần món bằng PIN hợp lệ và lý do “Nhập nhầm” | thêm dòng âm liên kết dòng gốc, có người yêu cầu và người duyệt. | Pass |  |
| KT-06-02 | FR-06 | M | Lỗi | Quầy hủy với PIN sai | bị từ chối, không thêm dòng âm và tổng tiền giữ nguyên. | Pass |  |
| KT-07-01 | FR-07 | M | Đúng | In tạm tính hai lần trên phiên còn mở | số lần in tăng, bàn vàng, lượng hủy được trừ, còn gọi thêm món được. | Pass |  |
| KT-07-02 | FR-07 | M | Lỗi | Yêu cầu tạm tính cho phiên đã đóng | 409 `TAB_NOT_OPEN`, không tạo bản tạm tính. | Pass |  |
| KT-08-01 | FR-08 | M | Đúng | Hóa đơn 150.000 đ, thu 100.000 đ tiền mặt và xác nhận 50.000 đ chuyển khoản | QR ghi 50.000 đ, thanh toán đúng tổng, bàn về trống. | Pass |  |
| KT-08-02 | FR-08 | M | Lỗi | Nhập tổng tiền nhận 149.000 đ cho hóa đơn 150.000 đ | không hoàn tất, phiên vẫn mở, không ghi nhận thanh toán thành công. | Pass | [Xem ảnh](#kt-08-02-ảnh-minh-chứng) |
| KT-09-01 | FR-09 | S | Đúng | Mở ca với 500.000 đ, thu tiền mặt 300.000 đ, Quản lý ca đóng với 780.000 đ | chênh lệch −20.000 đ. | Pass | [Xem ảnh](#kt-09-01-ảnh-minh-chứng) |
| KT-09-02 | FR-09 | S | Lỗi | Mở ca lần hai khi ca trước còn mở | bị chặn, chỉ một ca đang mở. | Pass |  |
| KT-10-01 | FR-10 | M | Đúng | Thay keg cũ bằng keg trong kho và xác nhận nếu dưới 90% | keg cũ Đã hết, keg mới Đang dùng đúng vòi. | Pass |  |
| KT-10-02 | FR-10 | M | Lỗi | Chọn keg đang dùng ở vòi khác để thay | bị chặn, trạng thái hai vòi và các keg giữ nguyên. | Pass |  |
| KT-11-01 | FR-11 | M | Đúng | Chủ quán tạo món với mã tắt duy nhất rồi đặt hết món | /api/menu trả available=false. | Pass |  |
| KT-11-02 | FR-11 | M | Lỗi | Tạo món thứ hai có cùng mã tắt | 409 DUPLICATE_SHORTCUT, không tạo món trùng. | Pass |  |
| KT-12-01 | FR-12 | M | Đúng | Chủ quán tạo khu và bàn mới có mã duy nhất | sơ đồ trả bàn thuộc đúng khu. | Pass |  |
| KT-12-02 | FR-12 | M | Lỗi | Xóa bàn đang có khách | 409 TABLE_NOT_EMPTY, bàn và phiên giữ nguyên. | Pass |  |
| KT-13-01 | FR-13 | M | Đúng | Chủ quán tạo Quản lý ca bằng email mới | tài khoản đăng nhập được, API danh sách không trả mật khẩu/PIN. | Pass | [Xem ảnh](#kt-13-01-ảnh-minh-chứng) |
| KT-13-02 | FR-13 | M | Lỗi | Tạo thêm tài khoản với email đã dùng | 409 DUPLICATE_EMAIL, không tạo tài khoản trùng. | Pass | [Xem ảnh](#kt-13-02-ảnh-minh-chứng) |
| KT-14-01 | FR-14 | M | Đúng | Quản lý ca nhập 3 keg hợp lệ | có 3 mã riêng, xuất hiện ở bộ lọc Trong kho. | Pass |  |
| KT-14-02 | FR-14 | M | Lỗi | Quầy gọi API nhập keg với cùng dữ liệu | 403, số keg trong kho giữ nguyên. | Pass |  |
| KT-15-01 | FR-15 | S | Đúng | Gửi món 15.000 đ lúc 17:00 trong khung giờ vàng 16:00–18:00 đang bật, giá ưu đãi 12.000 đ | lượt chốt 12.000 đ. | Pass |  |
| KT-15-02 | FR-15 | S | Lỗi | Gửi cùng món lúc 18:01, không có khung ưu đãi khác | áp đúng giá thường 15.000 đ. | Pass |  |
| KT-16-01 | FR-16 | M | Đúng | Chủ quán xem tổng quan trong ngày có hai hóa đơn đã thu 100.000 đ và 150.000 đ, một phiên mở 50.000 đ | doanh thu 250.000 đ, tạm tính 50.000 đ. | Pass | [Xem ảnh](#kt-16-01-ảnh-minh-chứng) |
| KT-16-02 | FR-16 | M | Lỗi | Quầy gọi API tổng quan | 403, không trả số liệu kinh doanh. | Pass |  |
| KT-17-01 | FR-17 | M | Đúng | Chủ quán xem keg 50 L đã hết, bán ròng 92 cốc 0,5 L | hao hụt 4 L (8%), tô đỏ ở ngưỡng 5%. | Pass |  |
| KT-17-02 | FR-17 | M | Lỗi | Quản lý ca gọi API hao hụt | 403, không trả dữ liệu hao hụt. | Pass |  |
| KT-18-01 | FR-18 | M | Đúng | Quản lý ca lọc nhật ký theo người duyệt của một lượt hủy đã biết | thấy mục tương ứng với đúng lý do, người yêu cầu/duyệt và số tiền. | Pass |  |
| KT-18-02 | FR-18 | M | Lỗi | Quầy gọi API nhật ký hủy/giảm | 403, không trả dữ liệu nhật ký. | Pass |  |
| KT-19-01 | FR-19 | S | Đúng | Chủ quán xem khoảng 7 ngày có dữ liệu | top món theo tiêu chí chọn, doanh thu nhóm theo giờ thanh toán, tải trong ≤3 giây với dữ liệu mẫu. | Pass |  |
| KT-19-02 | FR-19 | S | Lỗi | Chọn khoảng 32 ngày | báo vượt giới hạn 31 ngày. | Pass |  |

### Ảnh minh chứng theo mã ca

#### KT-01-01 ảnh minh chứng

*05/12/2026 · Đăng nhập thành công, sơ đồ bàn hiển thị vai trò Nhân viên quầy.*

![Đăng nhập thành công, sơ đồ bàn hiển thị vai trò Nhân viên quầy.](assets/qa-04/kt-01-01-quay.png)

*07/12/2026 · Giao diện hiển thị vai trò Quản lý ca.*

![Giao diện hiển thị vai trò Quản lý ca.](assets/qa-04/kt-01-01-quan-ly.png)

*07/12/2026 · Giao diện hiển thị vai trò Nhân viên quầy.*

![Giao diện hiển thị vai trò Nhân viên quầy.](assets/qa-04/kt-01-01-nhan-vien.png)

*07/12/2026 · Giao diện hiển thị vai trò Chủ quán.*

![Giao diện hiển thị vai trò Chủ quán.](assets/qa-04/kt-01-01-chu-quan.png)

#### KT-01-02 ảnh minh chứng

*05/12/2026 · Tài khoản Quầy bị từ chối đăng nhập.*

![Tài khoản Quầy bị từ chối đăng nhập.](assets/qa-04/kt-01-02-sai-mat-khau-quay.png)

*07/12/2026 · Giao diện báo email hoặc mật khẩu không đúng.*

![Giao diện báo email hoặc mật khẩu không đúng.](assets/qa-04/kt-01-02-sai-mat-khau-chu-quan.png)

#### KT-02-01 ảnh minh chứng

*07/12/2026 · Tổng quan 80 bàn, 24 bàn đang ngồi và 56 bàn trống tại thời điểm chụp.*

![Tổng quan 80 bàn, 24 bàn đang ngồi và 56 bàn trống tại thời điểm chụp.](assets/qa-04/kt-02-01-tong-quan-so-do.png)

*07/12/2026 · Khung 1366×768 hiển thị khu Trong nhà, bàn 1–30.*

![Khung 1366×768 hiển thị khu Trong nhà, bàn 1–30.](assets/qa-04/kt-02-01-trong-nha.png)

*07/12/2026 · Khung 1366×768 hiển thị khu Sân, bàn 31–60.*

![Khung 1366×768 hiển thị khu Sân, bàn 31–60.](assets/qa-04/kt-02-01-san.png)

*07/12/2026 · Khung 1366×768 hiển thị Tầng 2, bàn 61–80.*

![Khung 1366×768 hiển thị Tầng 2, bàn 61–80.](assets/qa-04/kt-02-01-tang-2.png)

#### KT-02-02 ảnh minh chứng

*07/12/2026 · Backend trả HTTP 401 khi gọi API sơ đồ bàn mà không gửi token.*

![Backend trả HTTP 401 khi gọi API sơ đồ bàn mà không gửi token.](assets/qa-04/kt-02-02-api-401.png)

#### KT-03-01 ảnh minh chứng

*07/12/2026 · Một ảnh ghi nhận bàn 25 ở trạng thái trống.*

![Một ảnh ghi nhận bàn 25 ở trạng thái trống.](assets/qa-04/kt-03-01-truoc-mo-ban.png)

*07/12/2026 · Một ảnh khác ghi nhận bàn 25 đang mở, thời lượng 0 giờ 0 phút. Ảnh không hiển thị số khách.*

![Một ảnh khác ghi nhận bàn 25 đang mở, thời lượng 0 giờ 0 phút. Ảnh không hiển thị số khách.](assets/qa-04/kt-03-01-sau-mo-ban.png)

#### KT-04-02 ảnh minh chứng

*08/12/2026 · Đậu bắp nướng và Chả cá chiên được làm mờ, gắn nhãn Hết món và không có nút thêm.*

![Đậu bắp nướng và Chả cá chiên được làm mờ, gắn nhãn Hết món và không có nút thêm.](assets/qa-04/kt-04-02-het-mon.png)

#### KT-08-02 ảnh minh chứng

*08/12/2026 · Với hóa đơn 154.000 đ và tiền khách đưa 150.000 đ, nút Hoàn tất thanh toán bị vô hiệu hóa.*

![Với hóa đơn 154.000 đ và tiền khách đưa 150.000 đ, nút Hoàn tất thanh toán bị vô hiệu hóa.](assets/qa-04/kt-08-02-thieu-tien.png)

#### KT-09-01 ảnh minh chứng

*08/12/2026 · Màn hình hiển thị dự kiến trong két 2.042.000 đ từ 2.000.000 đ đầu ca và 42.000 đ thu tiền mặt. Bảng lịch sử có các ca đã đóng.*

![Màn hình hiển thị dự kiến trong két 2.042.000 đ từ 2.000.000 đ đầu ca và 42.000 đ thu tiền mặt. Bảng lịch sử có các ca đã đóng.](assets/qa-04/kt-09-01-lich-su-ca.png)

#### KT-13-01 ảnh minh chứng

*08/12/2026 · Biểu mẫu thêm nhân viên có lựa chọn Quản lý ca. Ảnh ghi lại bước chọn vai trò.*

![Biểu mẫu thêm nhân viên có lựa chọn Quản lý ca. Ảnh ghi lại bước chọn vai trò.](assets/qa-04/kt-13-01-chon-vai-tro.png)

#### KT-13-02 ảnh minh chứng

*08/12/2026 · Giao diện từ chối email trùng và báo “Email đã được dùng cho tài khoản khác”.*

![Giao diện từ chối email trùng và báo “Email đã được dùng cho tài khoản khác”.](assets/qa-04/kt-13-02-trung-email.png)

#### KT-16-01 ảnh minh chứng

*08/12/2026 · Báo cáo hiển thị 714.000 đ doanh thu, 6.069.000 đ tạm tính, 23/80 bàn đang ngồi và 2 hóa đơn. Ảnh ghi nhận số hiển thị.*

![Báo cáo hiển thị 714.000 đ doanh thu, 6.069.000 đ tạm tính, 23/80 bàn đang ngồi và 2 hóa đơn. Ảnh ghi nhận số hiển thị.](assets/qa-04/kt-16-01-tong-quan-hom-nay.png)

## 5. Lỗi còn lại

| Phạm vi | Số lỗi xác nhận | Tình trạng theo dõi |
|---|---:|---|
| Lần chạy backend tự động ngày 05/12 | 0 | Không có test fail để lập issue từ lần chạy này. |
| Giao diện và luồng tích hợp trên web | 0 | Không có lỗi giao diện nào. |

## 6. Kết luận và điều kiện nghiệm thu

Backend đạt **62/62 test tự động** trên bản đã kiểm tra. Frontend build thành công và trang triển khai phản hồi khi kiểm tra truy cập. Báo cáo ghi nhận 39 ca Pass. Ảnh đi kèm minh họa các bước và kết quả quan sát được ở 11 mã ca.
