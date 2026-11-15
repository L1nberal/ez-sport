# 🏸 RACKET CAMPUS 3D (ĐÀ NẴNG EDITION) - TÀI LIỆU BÀN GIAO CHO CLAUDE CODE

Tài liệu này tóm tắt toàn bộ ngữ cảnh, kiến trúc kỹ thuật, trạng thái hiện tại của mã nguồn (`index.html`) và lộ trình tiếp theo để **Claude Code** có thể đọc hiểu ngay lập tức và tiếp tục phát triển các Phase tiếp theo.

---

## 1. TỔNG QUAN DỰ ÁN (PROJECT OVERVIEW)
- **Tên dự án:** Racket Campus 3D - Da Nang Edition
- **Thể loại:** 3D Web-based Multiplayer / Bot Sports Hub (Cầu lông, Pickleball, Bóng bàn).
- **Phong cách đồ họa:** Stylized 3D Chibi (lấy cảm hứng từ *Nintendo Switch Sports*), bối cảnh đặt tại trung tâm **Thành phố Đà Nẵng, Việt Nam** (Sông Hàn, Cầu Rồng, Sun Wheel, Tòa nhà Hành chính, đường Bạch Đằng).
- **Trạng thái file hiện tại:** Đang được đóng gói trong một file duy nhất `index.html` (Single-file prototype gồm HTML + Tailwind CSS + Three.js r128 + Post-Processing UnrealBloom).

---

## 2. KIẾN TRÚC CÔNG NGHỆ (TECH STACK)
- **3D Rendering:** `Three.js (r128)` + `EffectComposer`, `RenderPass`, `UnrealBloomPass` (hiệu ứng ánh sáng dịu, `toneMappingExposure = 0.94`).
- **UI/UX:** `Tailwind CSS (CDN)` + `Phosphor Icons` + Thiết kế Glassmorphism (`backdrop-filter: blur`).
- **Textures & Khuôn mặt nhân vật:** Toàn bộ Texture (khuôn mặt Chibi, mặt dựng cửa sổ tòa nhà cao tầng, gạch lát quảng trường, biển hiệu 3D) đều được sinh tự động bằng **HTML5 2D Canvas (`THREE.CanvasTexture`)** nên không phụ thuộc vào file ảnh bên ngoài.
- **Định hướng mở rộng khi tách module với Claude Code:**
  - Chuyển đổi sang **Vite + TypeScript/JavaScript** (hoặc giữ cấu trúc module hóa).
  - Tích hợp **Rapier3D (`@dimforge/rapier3d-compat`)** hoặc hệ thống vật lý tùy chỉnh cho bóng/cầu.
  - Tích hợp **Colyseus** hoặc **Socket.io** cho phần đồng bộ vị trí sảnh chờ và phòng đấu Online (1v1, 2v2).

---

## 3. NHỮNG GÌ ĐÃ HOÀN THÀNH (PHASE 1 & PHASE 2)

### ✅ Phase 1: Khuôn viên 3D & Bối cảnh Đà Nẵng (`buildCampusGroundAndPlaza`, `buildCampusFenceAndTwoGates`, `buildDaNangCityBackdrop`)
1. **Khuôn viên trung tâm & Hàng rào bảo vệ:**
   - Bao quanh bởi hàng rào sắt mỹ thuật có trụ đá và hệ thống va chạm (`wallBoxColliders`).
   - Chỉ có **2 cổng ra vào**: **Cổng Chính** ở phía Nam ($Z = +36$, hướng ra đại lộ Nam Đà Nẵng) và **Cổng Phụ** ở phía Bắc ($Z = -36$, hướng thẳng ra bờ Sông Hàn và Cầu Rồng).
   - Quảng trường trung tâm có đài phun nước và cúp vàng xoay (`buildCentralFountain`).
2. **Bối cảnh Thành phố Đà Nẵng bao quanh:**
   - **Sông Hàn & Đường Bạch Đằng ($Z = -44.5$ đến $-115$):** Có vỉa hè đi bộ, lan can đá trắng dọc bờ sông, xe ô tô 3D chi tiết (có cabin kính, đèn pha/hậu, 4 bánh xe + mâm bạc) chạy hai chiều trên cả đường phía Bắc và đường phía Nam, cùng 2 du thuyền 2 tầng (`createDetailedCruiseBoat`) di chuyển trên sông.
   - **Cầu Rồng (Dragon Bridge):** Thân rồng vàng uốn lượn, có vây lưng, cáp treo dây văng đôi, đầu rồng phun lửa định kỳ (`dragonFireGroup`).
   - **Skyline Đà Nẵng:** Các tòa cao ốc (*TT Hành Chính, Novotel Danang, Vinpearl Riverfront, Danang Plaza, Han Tower*) có lưới cửa sổ kính sáng đèn (`createBuildingWindowTexture`) và **Vòng quay Mặt Trời (`sunWheelGroup`)** đang quay.
3. **3 Nhà thi đấu & Vùng tương tác (`CAMPUS_POIS` & `triggerRings`):**
   - **Nhà Thi Đấu Cầu Lông** ($X = 0, Z = -24.5$)
   - **Sân Pickleball Đà Nẵng** ($X = -28, Z = 0$)
   - **CLB Bóng Bàn Neo-Tokyo** ($X = 28, Z = 0$)
   - Mỗi nơi đều có vòng tròn phát sáng (`createTriggerRing`). Khi đi vào bán kính và nhấn phím `F` (hoặc click nút trên UI), Modal sảnh ghép trận sẽ mở ra.
4. **Hệ thống Thời tiết & Ánh sáng (`TIME_PRESETS`):**
   - Chuyển đổi tức thì giữa 3 chế độ: *Nắng Dịu Đà Nẵng*, *Hoàng Hôn Sông Hàn*, và *Đêm Pháo Hoa*.

### ✅ Phase 2: Nhân vật Chibi, NPC Quầy Ăn Vặt & Hệ thống UI (`createDetailedChibiCharacter`)
1. **Nhân vật Chibi 3D:**
   - Có đầy đủ đầu, thân, tay, chân, giày sneaker (chuyển động vung tay chân theo hàm `Math.sin` khi chạy).
   - **Lưu ý thiết kế quan trọng:** Nhân vật và NPC **không đeo vợt sau lưng** khi đi dạo ở khuôn viên (chỉ cầm vợt khi bước vào trận đấu ở Phase 3, 4, 5).
   - **Khuôn mặt Anime động (`generateCharacterFaceCanvas`):** Hướng chuẩn về phía trước ($+Z$), có 4 biểu cảm (*Vui vẻ, Quyết tâm, Nháy mắt, Kính ngầu*), đổi màu áo, đổi tên hiển thị trong **Studio Nhân Vật 3D**.
2. **Quầy Ăn Vặt NPC (`buildStreetFoodStalls`):**
   - **Xe Cá Viên Chiên Chú Tư** ($X = -10.5, Z = 10.5$): Mua cá viên chiên giá 150 Xu giúp tăng $+35\%$ tốc độ chạy (`GAME_STATE.speedMultiplier = 1.35`).
   - **Quầy Trà Tắc Cô Ba** ($X = 10.5, Z = 10.5$): Mua trà tắc giá 120 Xu giúp tăng $+25\%$ lực bật nhảy (`GAME_STATE.jumpBoost = 1.25`).

---

## 4. CẤU TRÚC BIẾN & HÀM QUAN TRỌNG TRONG `index.html`

- `GAME_STATE`: Object lưu toàn bộ trạng thái người chơi (tên, xu, buff tốc độ/nhảy, góc camera, trạng thái phím bấm `keys`, vùng đang đứng `activeZone`).
- `CAMPUS_POIS`: Tọa độ và thông tin của 3 nhà thi đấu + 2 quầy ăn vặt NPC.
- `buildingColliders` & `wallBoxColliders`: Mảng chứa các vùng va chạm hình tròn (tòa nhà, đài phun nước, quầy hàng) và hình chữ nhật (hàng rào khuôn viên). Được kiểm tra trong hàm `checkFenceAndBuildingCollisions(nextX, nextZ)`.
- `startBotMatch()`, `createOnlineRoom()`, `joinExistingRoom()`: Các hàm Hook đã được gắn sẵn vào nút bấm trong Modal sảnh đấu (`#arena-modal`). **Đây chính là điểm nối (Entry Point) để bắt đầu code Phase 3, 4, 5.**

---

## 5. KẾ HOẠCH TRIỂN KHAI TIẾP THEO (DÀNH CHO CLAUDE CODE)

### 🎯 Phase 3: Xây dựng cơ chế trò chơi Cầu Lông (Badminton Mechanics)
- **Luồng chuyển cảnh:** Khi người chơi bấm `startBotMatch()` (khi `GAME_STATE.currentArenaType === 'badminton'`), chuyển camera vào bên trong sân Cầu Lông (hoặc dựng một Scene/Sub-group sân Cầu Lông tiêu chuẩn $13.4\text{m} \times 6.1\text{m}$, lưới cao $1.55\text{m}$), ẩn HUD khuôn viên và hiện **Scoreboard Cầu Lông**. lúc này gắn thêm Mesh cây vợt vào tay phải nhân vật (`playerParts.rightArm`).
- **Vật lý quả cầu lông (Shuttlecock Aerodynamic Drag):**
  - Quả cầu có lực cản không khí rất lớn, bay vọt nhanh khi vừa chạm vợt và giảm tốc đột ngột, rơi gần như thẳng đứng ở cuối quỹ đạo:
    $$\vec{F}_{drag} = -\frac{1}{2} \rho v^2 C_d A \hat{v}$$
- **Các cú đánh (Shot Types) & Hitbox:**
  - Dùng Hitbox hình cầu phía trước nhân vật khi nhấn phím đánh:
    - **Phông cầu (Clear - Phím J / Chuột trái):** Góc phóng cao ($40^\circ - 50^\circ$), đẩy cầu về cuối sân đối phương.
    - **Đập cầu (Jump Smash - Nhấn Space nhảy + Chuột trái):** Góc chúc xuống mạnh, vận tốc ban đầu cực đại.
    - **Bỏ nhỏ (Drop Shot - Phím K / Chuột phải):** Lực nhẹ vừa đủ qua lưới.
- **Bot AI:** Ngay khi người chơi đánh cầu, tính điểm rơi dự kiến $(x_{land}, z_{land})$ để điều khiển Bot chạy tới đón cầu và đánh trả.

### 🎯 Phase 4: Xây dựng cơ chế trò chơi Pickleball
- **Vật lý bóng nhựa đục lỗ:** Hệ số nảy (Restitution) thấp khoảng $0.45$, chịu trọng lực chuẩn và ma sát mặt sân khi chạm đất.
- **Luật đặc thù cần lập trình (State Machine):**
  1. **Non-Volley Zone (Khu vực Bếp / The Kitchen):** Vùng $2.13\text{m}$ tính từ lưới mỗi bên (màu cam). Nếu người chơi đứng trong vùng này và đánh bóng khi bóng **chưa nảy chạm sân** (Volley) $\rightarrow$ Báo lỗi *Kitchen Fault* và xử thua điểm.
  2. **Luật 2 lần nảy (Two-Bounce Rule):** Giao bóng dưới thắt lưng chéo sân $\rightarrow$ Bên nhận phải để bóng nảy 1 lần $\rightarrow$ Bên giao cũng phải để bóng nảy thêm 1 lần trước khi được đánh Volley trên không.
- **Điều khiển:** Hỗ trợ cú đánh mạnh (*Drive*) và cú gõ nhẹ vào vùng bếp (*Dink*).

### 🎯 Phase 5: Xây dựng cơ chế trò chơi Bóng Bàn (Table Tennis)
- **Camera & Điều khiển:** Khóa camera cận cảnh phía sau bàn bóng bàn ($2.74\text{m} \times 1.525\text{m}$). Người chơi di chuyển chuột để điều khiển vị trí vợt trực tiếp và vuốt chuột để tạo độ xoáy.
- **Vật lý độ xoáy (Magnus Effect):**
  - Áp dụng lực Magnus làm cong quỹ đạo bóng:
    $$\vec{F}_{Magnus} = S (\vec{\omega} \times \vec{v})$$
  - Hỗ trợ **Topspin** (xoáy lên - bóng cắm nhanh xuống bàn và nảy vọt đi) và **Backspin** (xoáy xuống - bóng lơ lửng và nảy khựng lại).
- **Quy tắc tính điểm:** Khi giao bóng (Serve), bóng bắt buộc phải nảy 1 lần bên mặt bàn của mình trước khi qua lưới và chạm mặt bàn đối phương.

---

## 6. PROMPT MẪU ĐỂ BẠN DÁN VÀO CLAUDE CODE

> **Copy đoạn bên dưới gửi cho Claude Code:**
>
> *"Hãy đọc file `PROJECT_HANDOFF.md` và `index.html`. Hiện tại Phase 1 (Khuôn viên Đà Nẵng 3D) và Phase 2 (Tạo nhân vật Chibi, NPC ăn vặt, UI Sảnh chờ) đã hoàn thành trong `index.html`. Bây giờ hãy giúp tôi triển khai **Phase 3: Cơ chế trò chơi Cầu Lông (Badminton Mechanics)** khi người chơi bấm nút `ĐẤU VỚI BOT AI NGAY` (`startBotMatch()`) tại Nhà Thi Đấu Cầu Lông. Yêu cầu: Tạo sân cầu lông 3D tiêu chuẩn, gắn vợt vào tay phải nhân vật và Bot, lập trình vật lý quả cầu lông có lực cản không khí (Aerodynamic Drag), hỗ trợ 3 cú đánh (Clear, Drop Shot, Jump Smash), Bot AI tự động di chuyển đón cầu, bảng tỷ số trực quan và nút Thoát trận để quay lại khuôn viên Đà Nẵng."*