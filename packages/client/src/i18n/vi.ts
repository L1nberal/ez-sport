/** Every word the player can read or hear from a screen reader. */
export const vi = {
  signs: {
    bridge: { title: 'CẦU RỒNG' },
    badminton: { title: 'NHÀ THI ĐẤU CẦU LÔNG', subtitle: 'Khuôn viên Đà Nẵng' },
    pickleball: { title: 'SÂN PICKLEBALL', subtitle: 'Khuôn viên Đà Nẵng' },
    tabletennis: { title: 'CLB BÓNG BÀN', subtitle: 'Khuôn viên Đà Nẵng' },
    gateSouth: { title: 'CỔNG CHÍNH', subtitle: 'Racket Campus Đà Nẵng' },
    gateNorth: { title: 'CỔNG SÔNG HÀN', subtitle: 'Lối ra Cầu Rồng' },
    fishball: { title: 'CÁ VIÊN CHIÊN', subtitle: 'Chú Tư' },
    drinks: { title: 'TRÀ TẮC', subtitle: 'Cô Ba' },
    towers: {
      'hanh-chinh': { title: 'TT HÀNH CHÍNH' },
      novotel: { title: 'NOVOTEL' },
      vinpearl: { title: 'VINPEARL' },
      'danang-plaza': { title: 'DANANG PLAZA' },
      'han-tower': { title: 'HAN TOWER' },
    },
  },
  loading: 'Đang mở cửa khuôn viên…',
  hud: { guest: 'Khách', campus: 'Racket Campus Đà Nẵng' },
  hints: {
    move: { key: 'WASD', action: 'Di chuyển' },
    jump: { key: 'Dấu cách', action: 'Nhảy' },
    look: { key: 'Kéo chuột', action: 'Xoay góc nhìn' },
  },
  map: { label: 'Bản đồ khuôn viên. Chạm để chạy tới, nhấn Enter để về lối vào quảng trường.' },
  blocked: 'Không tới được chỗ này',
  prompt: { action: 'Tìm hiểu', key: 'F' },
  panel: { close: 'Đóng' },
  menu: { button: 'Mở trình đơn', credits: 'Giới thiệu và bản quyền' },
  credits: {
    title: 'Giới thiệu và bản quyền',
    about: 'Racket Campus 3D là khuôn viên thể thao bên sông Hàn, Đà Nẵng. Cảm ơn những tác giả đã chia sẻ tác phẩm của mình!',
    models: 'Mô hình 3D',
    software: 'Phông chữ và phần mềm',
    parts: [
      { title: 'Be Vietnam Pro', author: 'The Be Vietnam Pro Project Authors', licence: 'OFL-1.1', source: 'fonts.google.com/specimen/Be+Vietnam+Pro' },
      { title: 'three.js', author: 'three.js authors', licence: 'MIT', source: 'threejs.org' },
    ],
  },
  touch: { jump: 'Nhảy' },
  mood: {
    button: {
      day: 'Đổi thời gian trong ngày: đang là Ngày nắng',
      sunset: 'Đổi thời gian trong ngày: đang là Hoàng hôn',
      night: 'Đổi thời gian trong ngày: đang là Đêm sông Hàn',
    },
    names: { day: 'Ngày nắng', sunset: 'Hoàng hôn', night: 'Đêm sông Hàn' },
  },
  rotate: 'Xoay ngang điện thoại để chơi',
  recovery: {
    working: 'Đang khôi phục hình ảnh…',
    failed: 'Không khôi phục được hình ảnh',
    retry: 'Thử lại',
  },
  zones: {
    badminton: {
      name: 'Cầu lông',
      runTo: 'Chạy tới nhà thi đấu cầu lông',
      status: 'Đang hoàn thiện',
      about: 'Sân gỗ, lưới mới và những pha đập cầu cháy sân đang được chuẩn bị. Đây sẽ là môn mở cửa đầu tiên!',
    },
    pickleball: {
      name: 'Pickleball',
      runTo: 'Chạy tới sân pickleball',
      status: 'Sắp ra mắt',
      about: 'Mặt sân đã sơn xong, chỉ còn chờ người chơi. Hẹn gặp bạn bên lưới trong thời gian tới nhé!',
    },
    tabletennis: {
      name: 'Bóng bàn',
      runTo: 'Chạy tới câu lạc bộ bóng bàn',
      status: 'Sắp ra mắt',
      about: 'Đèn lồng đã treo, bàn bóng đang trên đường tới. Khởi động cổ tay trước đi nào!',
    },
    fishball: {
      name: 'Cá viên chiên',
      runTo: 'Chạy tới quầy cá viên chiên',
      status: 'Quầy sắp mở',
      about: 'Chú Tư đang đun nóng chảo dầu. Vài hôm nữa ghé lại là có cá viên nóng giòn!',
    },
    drinks: {
      name: 'Trà tắc',
      runTo: 'Chạy tới quầy trà tắc',
      status: 'Quầy sắp mở',
      about: 'Cô Ba đang vắt tắc và chuẩn bị đá lạnh. Chơi xong mà có một ly thì còn gì bằng!',
    },
  },
} as const;
