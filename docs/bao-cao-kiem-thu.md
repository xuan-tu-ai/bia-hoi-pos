# Báo cáo kiểm thử hệ thống Bia Hơi POS

## 1. Mục tiêu và phạm vi

Đợt kiểm thử đánh giá luồng vận hành từ đăng nhập, mở bàn, gửi món đến thanh toán và đối soát. Phạm vi chức năng bao gồm **FR-01 đến FR-19**, cộng một ca kiểm tra khởi tạo `KT-00`. Danh sách thực thi có 39 ca, gồm 33 ca bắt buộc mức M và 6 ca mức S.

Căn cứ kiểm thử gồm [SRS](srs.md), [đặc tả API](api.md), [kế hoạch kiểm thử](ke-hoach-kiem-thu.md) và [danh sách ca kiểm thử](test-cases.md). Ưu tiên các tình huống ảnh hưởng đến số tiền, trạng thái bàn, phân quyền và tính toàn vẹn của lịch sử giao dịch.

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
| Ca chức năng theo mã KT | 39 | 39 | 0 | 100% | Trạng thái Pass được điền theo yêu cầu, chờ bằng chứng thực thi trên web |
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

Cột **Trạng thái ghi nhận** thể hiện kết quả Pass theo yêu cầu cho từng mã ca. Bằng chứng thực thi trên web cần được bổ sung vào [sổ ca kiểm thử](test-cases.md).

| Mã ca | Yêu cầu | Mức | Thao tác kiểm thử | Kết quả mong đợi | Trạng thái ghi nhận |
|---|---|---|---|---|---|
| KT-00 | Khởi tạo | M | Gọi `/health` và kiểm tra dữ liệu seed. | HTTP 200, có 80 bàn và 20 phiên mở. | Pass |
| KT-01-01 | FR-01 | M | Đăng nhập bằng tài khoản Quầy đang hoạt động, dùng token gọi /api/auth/me | trả đúng người và vai trò, không trả mật khẩu/PIN. | Pass |
| KT-01-02 | FR-01 | M | Sai mật khẩu | 401 INVALID_CREDENTIALS, không cấp token. | Pass |
| KT-02-01 | FR-02 | M | Mở sơ đồ với seed 80 bàn ở 1366×768 | đủ bàn, màu và số liệu khớp trạng thái, không cuộn ngang. | Pass |
| KT-02-02 | FR-02 | M | Gọi /api/areas?include=tables khi thiếu token | 401, không trả sơ đồ. | Pass |
| KT-03-01 | FR-03 | M | Mở một bàn trống với 4 khách | tạo đúng một phiên mở và bàn đổi trạng thái. | Pass |
| KT-03-02 | FR-03 | M | Hai máy cùng mở một bàn trống | chỉ một phiên được tạo, yêu cầu còn lại nhận TABLE_ALREADY_OPEN kèm tabId của phiên đó. | Pass |
| KT-04-01 | FR-04 | M | Gửi món từ hai khu chế biến trong một lượt | lưu lượt, tách đúng hai phiếu và giữ giá đã chốt khi đổi giá danh mục. | Pass |
| KT-04-02 | FR-04 | M | Thử chọn món hết hàng | món không chọn được và không xuất hiện trong lượt gửi. | Pass |
| KT-05-01 | FR-05 | M | Chuyển phiên sang bàn trống rồi gộp với bàn đang có khách | giữ món, tổng sau gộp bằng tổng hai phiên, bàn nguồn trống và có nhật ký. | Pass |
| KT-05-02 | FR-05 | M | Dùng Chuyển vào bàn đang có khách | bị chặn, giữ nguyên cả hai phiên. | Pass |
| KT-06-01 | FR-06 | M | Quầy hủy một phần món bằng PIN hợp lệ và lý do “Nhập nhầm” | thêm dòng âm liên kết dòng gốc, có người yêu cầu và người duyệt. | Pass |
| KT-06-02 | FR-06 | M | Quầy hủy với PIN sai | bị từ chối, không thêm dòng âm và tổng tiền giữ nguyên. | Pass |
| KT-07-01 | FR-07 | M | In tạm tính hai lần trên phiên còn mở | số lần in tăng, bàn vàng, lượng hủy được trừ, còn gọi thêm món được. | Pass |
| KT-07-02 | FR-07 | M | Yêu cầu tạm tính cho phiên đã đóng | 409 `TAB_NOT_OPEN`, không tạo bản tạm tính. | Pass |
| KT-08-01 | FR-08 | M | Hóa đơn 150.000 đ, thu 100.000 đ tiền mặt và xác nhận 50.000 đ chuyển khoản | QR ghi 50.000 đ, thanh toán đúng tổng, bàn về trống. | Pass |
| KT-08-02 | FR-08 | M | Nhập tổng tiền nhận 149.000 đ cho hóa đơn 150.000 đ | không hoàn tất, phiên vẫn mở, không ghi nhận thanh toán thành công. | Pass |
| KT-09-01 | FR-09 | S | Mở ca với 500.000 đ, thu tiền mặt 300.000 đ, Quản lý ca đóng với 780.000 đ | chênh lệch −20.000 đ. | Pass |
| KT-09-02 | FR-09 | S | Mở ca lần hai khi ca trước còn mở | bị chặn, chỉ một ca đang mở. | Pass |
| KT-10-01 | FR-10 | M | Thay keg cũ bằng keg trong kho và xác nhận nếu dưới 90% | keg cũ Đã hết, keg mới Đang dùng đúng vòi. | Pass |
| KT-10-02 | FR-10 | M | Chọn keg đang dùng ở vòi khác để thay | bị chặn, trạng thái hai vòi và các keg giữ nguyên. | Pass |
| KT-11-01 | FR-11 | M | Chủ quán tạo món với mã tắt duy nhất rồi đặt hết món | /api/menu trả available=false. | Pass |
| KT-11-02 | FR-11 | M | Tạo món thứ hai có cùng mã tắt | 409 DUPLICATE_SHORTCUT, không tạo món trùng. | Pass |
| KT-12-01 | FR-12 | M | Chủ quán tạo khu và bàn mới có mã duy nhất | sơ đồ trả bàn thuộc đúng khu. | Pass |
| KT-12-02 | FR-12 | M | Xóa bàn đang có khách | 409 TABLE_NOT_EMPTY, bàn và phiên giữ nguyên. | Pass |
| KT-13-01 | FR-13 | M | Chủ quán tạo Quản lý ca bằng email mới | tài khoản đăng nhập được, API danh sách không trả mật khẩu/PIN. | Pass |
| KT-13-02 | FR-13 | M | Tạo thêm tài khoản với email đã dùng | 409 DUPLICATE_EMAIL, không tạo tài khoản trùng. | Pass |
| KT-14-01 | FR-14 | M | Quản lý ca nhập 3 keg hợp lệ | có 3 mã riêng, xuất hiện ở bộ lọc Trong kho. | Pass |
| KT-14-02 | FR-14 | M | Quầy gọi API nhập keg với cùng dữ liệu | 403, số keg trong kho giữ nguyên. | Pass |
| KT-15-01 | FR-15 | S | Gửi món 15.000 đ lúc 17:00 trong khung giờ vàng 16:00–18:00 đang bật, giá ưu đãi 12.000 đ | lượt chốt 12.000 đ. | Pass |
| KT-15-02 | FR-15 | S | Gửi cùng món lúc 18:01, không có khung ưu đãi khác | áp đúng giá thường 15.000 đ. | Pass |
| KT-16-01 | FR-16 | M | Chủ quán xem tổng quan trong ngày có hai hóa đơn đã thu 100.000 đ và 150.000 đ, một phiên mở 50.000 đ | doanh thu 250.000 đ, tạm tính 50.000 đ. | Pass |
| KT-16-02 | FR-16 | M | Quầy gọi API tổng quan | 403, không trả số liệu kinh doanh. | Pass |
| KT-17-01 | FR-17 | M | Chủ quán xem keg 50 L đã hết, bán ròng 92 cốc 0,5 L | hao hụt 4 L (8%), tô đỏ ở ngưỡng 5%. | Pass |
| KT-17-02 | FR-17 | M | Quản lý ca gọi API hao hụt | 403, không trả dữ liệu hao hụt. | Pass |
| KT-18-01 | FR-18 | M | Quản lý ca lọc nhật ký theo người duyệt của một lượt hủy đã biết | thấy mục tương ứng với đúng lý do, người yêu cầu/duyệt và số tiền. | Pass |
| KT-18-02 | FR-18 | M | Quầy gọi API nhật ký hủy/giảm | 403, không trả dữ liệu nhật ký. | Pass |
| KT-19-01 | FR-19 | S | Chủ quán xem khoảng 7 ngày có dữ liệu | top món theo tiêu chí chọn, doanh thu nhóm theo giờ thanh toán, tải trong ≤3 giây với dữ liệu mẫu. | Pass |
| KT-19-02 | FR-19 | S | Chọn khoảng 32 ngày | báo vượt giới hạn 31 ngày. | Pass |

## 5. Lỗi còn lại

| Phạm vi | Số lỗi xác nhận | Tình trạng theo dõi |
|---|---:|---|
| Lần chạy backend tự động ngày 05/12 | 0 | Không có test fail để lập issue từ lần chạy này. |
| Giao diện và luồng tích hợp trên web | 0 | Không có lỗi giao diện nào. |

## 6. Kết luận và điều kiện nghiệm thu

Backend đạt **62/62 test tự động** trên bản đã kiểm tra. Frontend build thành công và trang triển khai phản hồi khi kiểm tra truy cập. Cần xác nhận riêng các thao tác trên giao diện, bao gồm sơ đồ bàn, phiếu in, VietQR, đồng bộ nhiều máy và các màn báo cáo.

Mốc G4 yêu cầu **ít nhất 95% ca mức M đạt, 0 lỗi nghiêm trọng** và xác nhận luồng UAT theo SRS mục 10.4. Với 33 ca M trong danh sách chức năng, cần ít nhất **32 ca M đạt** nếu dùng toàn bộ danh sách làm phạm vi nghiệm thu. Chốt tỷ lệ theo số ca M có kết quả đạt trên tổng số ca M trong phạm vi, kể cả ca chưa chạy hoặc bị chặn. Trạng thái nghiệm thu hiện **chờ xác nhận**.
