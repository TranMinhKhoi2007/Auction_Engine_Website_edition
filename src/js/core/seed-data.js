/**
 * AUCTION ENGINE - INITIAL DEMO SEED DATA & CONSTANTS
 * Default rooms, users, categories, audit logs, and storage keys.
 */

export const STORAGE_KEYS = {
    ROOMS: 'AE_ROOMS_V10_FINAL',
    USERS: 'AE_USERS_V10_FINAL',
    CURRENT_USER: 'AE_CURRENT_USER_V10_FINAL',
    DEPOSITS: 'AE_DEPOSITS_V10_FINAL',
    BIDS: 'AE_BIDS_V10_FINAL',
    EVENTS: 'AE_EVENTS_V10_FINAL',
    WATCHLIST: 'AE_WATCHLIST_V10_FINAL',
    NOTIFICATIONS: 'AE_NOTIFICATIONS_V10_FINAL',
    AUDIT_LOGS: 'AE_AUDIT_LOGS_V10_FINAL',
    CATEGORIES: 'AE_CATEGORIES_V10_FINAL',
    TRANSACTIONS: 'AE_TRANSACTIONS_V10_FINAL',
    VAULT: 'AE_VAULT_V10_FINAL',
    THEME: 'AE_THEME_V10_FINAL'
  };

export function getLotStatus(lot) {
    if (!lot) return 'ENDED';
    let now = Date.now();
    if (lot.status === 'ENDED') return 'ENDED';
    if (lot.status === 'LIVE') {
      if (lot.endTime && now >= new Date(lot.endTime).getTime()) {
        return 'ENDED';
      }
      return 'LIVE';
    }
    if (lot.status === 'PENDING_APPROVAL') return 'PENDING_APPROVAL';
    if (lot.status === 'REJECTED') return 'REJECTED';
    if (lot.status === 'WAITING' || !lot.status) {
      return 'WAITING';
    }
    return lot.status;
  }

export function generateFallbackSVG(title, category) {
    let escXml = (s) => String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
    let rawTitle = String(title || 'AUCTION LOT');
    let safeTitle = escXml(rawTitle.length > 40 ? rawTitle.substring(0, 37) + '...' : rawTitle);
    let safeCat = escXml(String(category || 'PREMIUM LOT').toUpperCase());
    let svg = '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">' +
      '<rect width="100%" height="100%" fill="#F8FAFC"/>' +
      '<rect x="20" y="20" width="760" height="560" fill="none" stroke="#E2E8F0" stroke-width="2"/>' +
      '<circle cx="400" cy="250" r="90" fill="none" stroke="#0F172A" stroke-width="1.5" stroke-dasharray="6 4" opacity="0.3"/>' +
      '<text x="400" y="420" font-family="Newsreader, serif" font-size="18" font-weight="600" fill="#64748B" letter-spacing="3" text-anchor="middle">' + safeCat + '</text>' +
      '<text x="400" y="460" font-family="Plus Jakarta Sans, sans-serif" font-size="20" font-weight="700" fill="#0F172A" text-anchor="middle">' + safeTitle + '</text>' +
      '<text x="400" y="500" font-family="JetBrains Mono, monospace" font-size="12" fill="#64748B" text-anchor="middle">AUCTIONENGINE FINE AUCTIONS • GENEVA</text>' +
    '</svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

export function getInitialUsers() {
    return [
      {
        uid: 'usr-thang-6651',
        fullName: 'Phạm Ngọc Thắng',
        mssv: '6651071071',
        email: 'thang.pn@aurelia.ch',
        paddleId: '#PD-6651',
        walletAvailable: 25000000000, // 25 Tỷ ₫
        walletEscrow: 0,
        role: 'admin',
        isAdmin: true,
        password: 'admin',
        avatar: 'assets/images/user_thang.webp',
        creditLimit: 50000000000
      },
      {
        uid: 'usr-tan-2048',
        fullName: 'Phan Minh Tân',
        mssv: '6651072048',
        email: 'tan.pm@aurelia.ch',
        paddleId: '#PD-2048',
        walletAvailable: 18000000000, // 18 Tỷ ₫
        walletEscrow: 0,
        role: 'VIP_COLLECTOR',
        avatar: 'assets/avatars/avatar-emerald.svg',
        creditLimit: 30000000000
      },
      {
        uid: 'usr-khoi-9912',
        fullName: 'Nguyễn Minh Khôi',
        mssv: '6651079912',
        email: 'khoi.nm@aurelia.ch',
        paddleId: '#PD-9912',
        walletAvailable: 15000000000, // 15 Tỷ ₫
        walletEscrow: 0,
        role: 'PRO_BIDDER',
        avatar: 'assets/avatars/avatar-sapphire.svg',
        creditLimit: 25000000000
      },
      {
        uid: 'usr-bao-3390',
        fullName: 'Trần Hoàng Bảo',
        mssv: '6651073390',
        email: 'bao.th@aurelia.ch',
        paddleId: '#PD-3390',
        walletAvailable: 20000000000, // 20 Tỷ ₫
        walletEscrow: 0,
        role: 'ART_CONNOISSEUR',
        avatar: 'assets/avatars/avatar-bronze.svg',
        creditLimit: 40000000000
      }
    ];
  }

export function getBaseRooms() {
    return [
      {
        roomId: 'room-101',
        id: 'lot-101',
        lotNumber: '101',
        roomPin: '839201',
        title: 'Patek Philippe Nautilus 5711/1R Rose Gold 18K',
        category: 'watches',
        categoryName: 'Đồng hồ cao cấp & cổ điển',
        shortDesc: 'Tuyệt tác chế tác đỉnh cao Geneva, vỏ vàng hồng 18K nguyên khối, mặt số nâu ombre sọc ngang kinh điển, chứng nhận Geneva Seal.',
        startPrice: 2400000000,
        stepPrice: 50000000,
        depositAmount: 360000000, // 15%
        durationMinutes: 45,
        durationSeconds: 2700,
        featured: true,
        sellerId: 'usr-thang-6651',
        sellerName: 'Phạm Ngọc Thắng',
        sellerPaddleId: '#PD-6651',
        likedBy: [],
        baseLikes: 46,
        likesCount: 46,
        images: [
          'assets/images/nautilus-5711r.webp',
          'assets/images/patek_nautilus_caseback.webp',
          'assets/images/patek_nautilus_profile.webp'
        ],
        specs: {
          'Loại bộ máy': 'Automatic Calibre 324 S C',
          'Chất liệu vỏ & dây': 'Vàng hồng 18K nguyên khối',
          'Kích thước mặt (Size)': '40 mm',
          'Phụ kiện đi kèm': 'Fullbox, đầy đủ hộp, sổ và thẻ bảo hành chính hãng'
        },
        appraisal: {
          inspector: "Sotheby's Horology Geneva Bureau",
          score: '10/10 (Mint Pristine)',
          certNo: 'PP-CH-839201',
          provenance: 'Bộ sưu tập Hoàng gia Liechtenstein'
        }
      },
      {
        roomId: 'room-102',
        id: 'lot-102',
        lotNumber: '102',
        roomPin: '911300',
        title: 'Porsche 911 GT3 RS Weissach Package 2024',
        category: 'hypercars',
        categoryName: 'Siêu xe & xe cổ điển',
        shortDesc: 'Vũ khí đường đua đỉnh cao thế hệ 992, gói khí động học chủ động DRS, nắp capo và nóc carbon trần Weissach nguyên bản.',
        startPrice: 14500000000,
        stepPrice: 200000000,
        depositAmount: 2175000000, // 15%
        durationMinutes: 50,
        durationSeconds: 3000,
        featured: true,
        sellerId: 'usr-thang-6651',
        sellerName: 'Phạm Ngọc Thắng',
        sellerPaddleId: '#PD-6651',
        likedBy: [],
        baseLikes: 39,
        likesCount: 39,
        images: [
          'assets/images/gt3rs-weissach.webp'
        ],
        specs: {
          'Năm sản xuất': '2024',
          'Số ODO': '120 km',
          'Động cơ & Hộp số': '4.0L Boxer 6 hút khí tự nhiên (525 HP), PDK 7 cấp',
          'Xuất xứ / Pháp lý': 'Nhập khẩu chính hãng Đức (Stuttgart), HQCN'
        },
        appraisal: {
          inspector: 'Porsche Classic Center Stuttgart',
          score: '9.9/10',
          certNo: 'P-DE-911300',
          provenance: 'Phân bổ chính hãng đại lý Porsche Munich'
        }
      },
      {
        roomId: 'room-103',
        id: 'lot-103',
        lotNumber: '103',
        roomPin: '582019',
        title: 'Rolex Cosmograph Daytona Chronometer Platinum',
        category: 'watches',
        categoryName: 'Đồng hồ cao cấp & cổ điển',
        shortDesc: 'Bản kỷ niệm 50 năm mặt số Ice Blue độc quyền, vành bezel gốm Cerachrom nâu hạt dẻ, vỏ bạch kim 950 đầm chắc quý hiếm.',
        startPrice: 1250000000,
        stepPrice: 30000000,
        depositAmount: 187500000, // 15%
        durationMinutes: 35,
        durationSeconds: 2100,
        featured: false,
        sellerId: 'usr-thang-6651',
        sellerName: 'Phạm Ngọc Thắng',
        sellerPaddleId: '#PD-6651',
        likedBy: [],
        baseLikes: 35,
        likesCount: 35,
        images: [
          'assets/images/daytona-platinum.webp'
        ],
        specs: {
          'Loại bộ máy': 'Automatic Calibre 4130 Chronograph',
          'Chất liệu vỏ & dây': 'Bạch kim Platinum 950 nguyên khối',
          'Kích thước mặt (Size)': '40 mm',
          'Phụ kiện đi kèm': 'Fullbox, đầy đủ hộp và thẻ 2023'
        },
        appraisal: {
          inspector: "Christie's Watches Department",
          score: '9.8/10',
          certNo: 'RLX-CH-582019',
          provenance: 'Bộ sưu tập tư nhân Zurich'
        }
      },
      {
        roomId: 'room-104',
        id: 'lot-104',
        lotNumber: '104',
        roomPin: '488900',
        title: 'Ferrari F8 Tributo Rosso Corsa Speciale',
        category: 'hypercars',
        categoryName: 'Siêu xe & xe cổ điển',
        shortDesc: 'Đỉnh cao động cơ V8 tăng áp kép đặt giữa mạnh nhất Maranello, sơn đỏ Rosso Corsa huyền thoại kết hợp gói khí động học S-Duct carbon.',
        startPrice: 11200000000,
        stepPrice: 150000000,
        depositAmount: 1680000000,
        durationMinutes: 40,
        durationSeconds: 2400,
        featured: false,
        sellerId: 'usr-thang-6651',
        sellerName: 'Phạm Ngọc Thắng',
        sellerPaddleId: '#PD-6651',
        likedBy: [],
        baseLikes: 32,
        likesCount: 32,
        images: [
          'assets/images/f8-tributo.webp'
        ],
        specs: {
          'Năm sản xuất': '2023',
          'Số ODO': '580 km',
          'Động cơ & Hộp số': '3.9L V8 Twin-Turbo (720 HP), F1 DCT 7 cấp',
          'Xuất xứ / Pháp lý': 'Nhập khẩu chính hãng Ý (Maranello), HQCN'
        },
        appraisal: {
          inspector: 'Ferrari Classiche Maranello Certified',
          score: '9.9/10 Pristine',
          certNo: 'FE-IT-488900',
          provenance: 'Chính chủ đặt hàng đợt 1 Ferrari S.p.A'
        }
      },
      {
        roomId: 'room-105',
        id: 'lot-105',
        lotNumber: '105',
        roomPin: '771029',
        title: 'Máy Ảnh Cơ Vintage Leica M6 Titanium Edition 1992',
        category: 'tech',
        categoryName: 'Thiết bị công nghệ',
        shortDesc: 'Phiên bản kỷ niệm bọc da đà điểu tự nhiên, thân máy titan nguyên khối cơ khí chuẩn xác 100%, đi kèm ống kính Summilux-M 50mm f/1.4 Titanium.',
        startPrice: 180000000,
        stepPrice: 5000000,
        depositAmount: 27000000,
        durationMinutes: 30,
        durationSeconds: 1800,
        featured: false,
        sellerId: 'usr-thang-6651',
        sellerName: 'Phạm Ngọc Thắng',
        sellerPaddleId: '#PD-6651',
        likedBy: [],
        baseLikes: 29,
        likesCount: 29,
        images: [
          'assets/images/leica-m6-titanium.webp'
        ],
        specs: {
          'Loại máy & Ngàm': 'Máy phim Rangefinder 35mm, ngàm M',
          'Năm sản xuất / Phiên bản': '1992 (Titanium Edition #288/1000)',
          'Tình trạng cơ & đo sáng': 'Tốc độ màn trập chuẩn xác 100%, đo sáng tốt',
          'Ngoại hình & Phụ kiện': 'Đẹp 98% (Mint), kèm ống kính Summilux-M 50mm f/1.4, bao da & cáp zin'
        },
        appraisal: {
          inspector: 'European Camera Historical Society',
          score: '9.7/10',
          certNo: 'CAM-DE-632001',
          provenance: 'Lưu trữ Bảo tàng Nhiếp ảnh Berlin'
        }
      },
      {
        roomId: 'room-106',
        id: 'lot-106',
        lotNumber: '106',
        roomPin: '339182',
        title: 'Claude Monet "L\'Aube Dorée" 1878 (Museum Oil on Canvas)',
        category: 'art',
        categoryName: 'Tranh nghệ thuật',
        shortDesc: 'Kiệt tác trường phái Ấn tượng miêu tả bình minh sông Seine, có chữ ký gốc của danh họa Claude Monet, đầy đủ hồ sơ lai lịch 146 năm.',
        startPrice: 8500000000,
        stepPrice: 100000000,
        depositAmount: 1275000000,
        durationMinutes: 60,
        durationSeconds: 3600,
        featured: false,
        sellerId: 'usr-thang-6651',
        sellerName: 'Phạm Ngọc Thắng',
        sellerPaddleId: '#PD-6651',
        likedBy: [],
        baseLikes: 27,
        likesCount: 27,
        images: [
          'assets/images/french_oil_painting.webp'
        ],
        specs: {
          'Tác giả & Năm sáng tác': 'Claude Monet (1878)',
          'Chất liệu': 'Sơn dầu trên toan (Oil on canvas)',
          'Kích thước': '65 x 81 cm',
          'Tình trạng khung & Chứng nhận': 'Khung mạ vàng nguyên bản, kèm hồ sơ giám định 146 năm'
        },
        appraisal: {
          inspector: "Wildenstein Plattner Institute (Paris)",
          score: '10/10 Museum Quality',
          certNo: 'ART-FR-339182',
          provenance: 'Bộ sưu tập tư nhân Durand-Ruel Paris'
        }
      },
      {
        roomId: 'room-107',
        id: 'lot-107',
        lotNumber: '107',
        roomPin: '662019',
        title: 'Audemars Piguet Royal Oak Gold Edition Chronometer',
        category: 'watches',
        categoryName: 'Đồng hồ cao cấp & cổ điển',
        shortDesc: 'Kiệt tác thể thao sang trọng vỏ vàng khối 18K, mặt số hoa văn Petite Tapisserie tinh xảo, bộ chuyển động tự động đỉnh cao Le Brassus.',
        startPrice: 1950000000,
        stepPrice: 35000000,
        depositAmount: 292500000,
        durationMinutes: 30,
        durationSeconds: 1800,
        featured: false,
        sellerId: 'usr-thang-6651',
        sellerName: 'Phạm Ngọc Thắng',
        sellerPaddleId: '#PD-6651',
        likedBy: [],
        baseLikes: 25,
        likesCount: 25,
        images: [
          'assets/images/royal-oak-gold.webp'
        ],
        specs: {
          'Loại bộ máy': 'Automatic Calibre 4302 In-House',
          'Chất liệu vỏ & dây': 'Vàng hồng 18K nguyên khối',
          'Kích thước mặt (Size)': '41 mm',
          'Phụ kiện đi kèm': 'Fullbox, đầy đủ hộp và thẻ đại lý Geneva 2023'
        },
        appraisal: {
          inspector: 'Geneva Horological Inspection Service',
          score: '9.9/10',
          certNo: 'AP-CH-662019',
          provenance: 'Đại lý ủy quyền chính thức Audemars Piguet Geneva'
        }
      },
      {
        roomId: 'room-108',
        id: 'lot-108',
        lotNumber: '108',
        roomPin: '884012',
        title: 'Mercedes-AMG GT Black Series Collector Edition',
        category: 'hypercars',
        categoryName: 'Siêu xe & xe cổ điển',
        shortDesc: 'Kỷ lục gia Nürburgring của Mercedes-AMG, động cơ V8 trục khuỷu phẳng flat-plane mạnh nhất lịch sử thương hiệu ngôi sao ba cánh.',
        startPrice: 16500000000,
        stepPrice: 200000000,
        depositAmount: 2475000000,
        durationMinutes: 45,
        durationSeconds: 2700,
        featured: false,
        sellerId: 'usr-thang-6651',
        sellerName: 'Phạm Ngọc Thắng',
        sellerPaddleId: '#PD-6651',
        likedBy: [],
        baseLikes: 23,
        likesCount: 23,
        images: [
          'assets/images/amg-black-series.webp'
        ],
        specs: {
          'Năm sản xuất': '2022',
          'Số ODO': '350 km',
          'Động cơ & Hộp số': '4.0L V8 Bi-Turbo Flat-Plane (730 HP), AMG Speedshift DCT 7 cấp',
          'Xuất xứ / Pháp lý': 'Nhập khẩu chính hãng Đức (Affalterbach), HQCN'
        },
        appraisal: {
          inspector: 'AMG Performance Center Affalterbach',
          score: '9.9/10',
          certNo: 'MB-DE-884012',
          provenance: 'Bộ sưu tập Siêu xe Bavaria'
        }
      },
      {
        roomId: 'room-109',
        id: 'lot-109',
        lotNumber: '109',
        roomPin: '112093',
        title: 'Bình Gốm Cổ Men Lam Triều Minh Thế Kỷ 15 (Imperial Ming Dynasty)',
        category: 'antiques',
        categoryName: 'Đồ cổ & cổ vật',
        shortDesc: 'Cổ vật Cung đình Cảnh Đức Trấn thời Tuyên Đức (1426-1435), họa tiết mây rồng 5 móng vẽ men lam coban Sumali quý giá bậc nhất.',
        startPrice: 6200000000,
        stepPrice: 100000000,
        depositAmount: 930000000,
        durationMinutes: 40,
        durationSeconds: 2400,
        featured: false,
        sellerId: 'usr-thang-6651',
        sellerName: 'Phạm Ngọc Thắng',
        sellerPaddleId: '#PD-6651',
        likedBy: [],
        baseLikes: 21,
        likesCount: 21,
        images: [
          'assets/images/ming-blue-vase.webp'
        ],
        specs: {
          'Niên đại / Thời kỳ': 'Thế kỷ 15 (Triều Minh Tuyên Đức 1426–1435)',
          'Chất liệu': 'Gốm sứ men lam coban Sumali vẽ tay',
          'Kích thước & Trọng lượng': 'Cao 38.5 cm, nặng 3.8 kg',
          'Tình trạng bảo tồn': 'Nguyên vẹn 100%, chưa qua phục chế'
        },
        appraisal: {
          inspector: 'Oxford Authentication Thermoluminescence Laboratory',
          score: '10/10 Imperial Certified',
          certNo: 'TL-OX-112093',
          provenance: 'Bộ sưu tập Huệ Đức Đường Hương Cảng'
        }
      },
      {
        roomId: 'room-110',
        id: 'lot-110',
        lotNumber: '110',
        roomPin: '250196',
        title: 'Ferrari 250 GTO 1962 Classic Legend Scaglietti',
        category: 'hypercars',
        categoryName: 'Siêu xe & xe cổ điển',
        shortDesc: 'Bảo vật vĩ đại nhất lịch sử xe hơi thể thao toàn cầu, thân xe chế tác thủ công Scaglietti, khối động cơ Tipo 168/62 Colombo V12 nguyên bản.',
        startPrice: 25000000000,
        stepPrice: 500000000,
        depositAmount: 3750000000,
        durationMinutes: 60,
        durationSeconds: 3600,
        featured: true,
        sellerId: 'usr-thang-6651',
        sellerName: 'Phạm Ngọc Thắng',
        sellerPaddleId: '#PD-6651',
        likedBy: [],
        baseLikes: 19,
        likesCount: 19,
        images: [
          'assets/images/ferrari-250-gto.webp'
        ],
        specs: {
          'Năm sản xuất': '1962',
          'Số ODO': '18.400 km',
          'Động cơ & Hộp số': '3.0L Colombo V12 hút khí tự nhiên, số sàn 5 cấp',
          'Xuất xứ / Pháp lý': 'Nhập khẩu Ý (Maranello), hồ sơ di sản Red Book'
        },
        appraisal: {
          inspector: 'Ferrari Classiche Maranello Red Book Certified',
          score: '10/10 Museum Legend',
          certNo: 'F250-GTO-1962',
          provenance: 'Bộ sưu tập Hoàng gia Monaco'
        }
      },
      {
        roomId: 'room-111',
        id: 'lot-111',
        lotNumber: '111',
        roomPin: '648291',
        title: 'Patek Philippe Aquanaut 5167A Stainless Steel',
        category: 'watches',
        categoryName: 'Đồng hồ cao cấp & cổ điển',
        shortDesc: 'Đồng hồ thể thao sang trọng vỏ thép không gỉ, mặt số đen dập nổi họa tiết quân cờ, dây cao su tropical đen nguyên bản.',
        startPrice: 850000000,
        stepPrice: 20000000,
        depositAmount: 127500000,
        durationMinutes: 30,
        durationSeconds: 1800,
        featured: false,
        sellerId: 'usr-thang-6651',
        sellerName: 'Phạm Ngọc Thắng',
        sellerPaddleId: '#PD-6651',
        likedBy: [],
        baseLikes: 18,
        likesCount: 18,
        images: [
          'assets/images/aquanaut-5167a.webp'
        ],
        specs: {
          'Loại bộ máy': 'Automatic Calibre 324 S C',
          'Chất liệu vỏ & dây': 'Thép không gỉ 316L, dây cao su Tropical đen',
          'Kích thước mặt (Size)': '40.8 mm',
          'Phụ kiện đi kèm': 'Fullbox, đầy đủ hộp và thẻ 2024'
        },
        appraisal: {
          inspector: 'Geneva Horology Bureau',
          score: '10/10',
          certNo: 'PP-5167A-648291',
          provenance: 'Bộ sưu tập Phạm Ngọc Thắng'
        }
      },
      {
        roomId: 'room-112',
        id: 'lot-112',
        lotNumber: '112',
        roomPin: '192834',
        title: 'Rolex Daytona Paul Newman Exotic Dial 1968 Ref. 6239',
        category: 'watches',
        categoryName: 'Đồng hồ cao cấp & cổ điển',
        shortDesc: 'Biểu tượng tối thượng của lịch sử đồng hồ cổ điển, mặt số Exotic trắng sữa kim phụ số học Art Deco đặc trưng.',
        startPrice: 7200000000,
        stepPrice: 100000000,
        depositAmount: 1080000000,
        durationMinutes: 45,
        durationSeconds: 2700,
        featured: false,
        sellerId: 'usr-thang-6651',
        sellerName: 'Phạm Ngọc Thắng',
        sellerPaddleId: '#PD-6651',
        likedBy: [],
        baseLikes: 58,
        likesCount: 58,
        images: [
          'assets/images/daytona-6239.webp'
        ],
        specs: {
          'Loại bộ máy': 'Lên cót tay Valjoux 722 Chronograph',
          'Chất liệu vỏ & dây': 'Thép không gỉ Oyster nguyên bản',
          'Kích thước mặt (Size)': '37 mm',
          'Phụ kiện đi kèm': 'Hộp cổ điển nguyên bản, hồ sơ thẩm định Geneva'
        },
        appraisal: {
          inspector: "Sotheby's Geneva Rare Watches Bureau",
          score: '10/10 Museum Historical Piece',
          certNo: 'PN-CH-192834',
          provenance: 'Bộ sưu tập Di sản Gia tộc De Rham'
        }
      },
      {
        roomId: 'room-113',
        id: 'lot-113',
        lotNumber: '113',
        roomPin: '772910',
        title: 'Rolls-Royce Phantom VIII Bespoke Celestial Edition',
        category: 'hypercars',
        categoryName: 'Siêu xe & xe cổ điển',
        shortDesc: 'Đỉnh cao xa xỉ của ngành xe hơi thế giới, trần sao Starlight Headliner khảm kim cương thật, sơn ngoại thất Diamond Black hai tông màu.',
        startPrice: 35000000000,
        stepPrice: 500000000,
        depositAmount: 5250000000,
        durationMinutes: 60,
        durationSeconds: 3600,
        featured: false,
        sellerId: 'usr-thang-6651',
        sellerName: 'Phạm Ngọc Thắng',
        sellerPaddleId: '#PD-6651',
        likedBy: [],
        baseLikes: 52,
        likesCount: 52,
        images: [
          'assets/images/rolls-royce-phantom-viii.webp'
        ],
        specs: {
          'Năm sản xuất': '2023',
          'Số ODO': '450 km',
          'Động cơ & Hộp số': '6.75L V12 Twin-Turbo, hộp số tự động ZF 8 cấp',
          'Xuất xứ / Pháp lý': 'Nhập khẩu chính hãng Anh Quốc (Goodwood), HQCN'
        },
        appraisal: {
          inspector: 'Rolls-Royce Motor Cars Goodwood Bureau',
          score: '10/10 Bespoke Pristine',
          certNo: 'RR-UK-772910',
          provenance: 'Giao dịch bảo mật khách hàng danh dự VIP'
        }
      },
      {
        roomId: 'room-114',
        id: 'lot-114',
        lotNumber: '114',
        roomPin: '720019',
        title: 'The Macallan 72 Years Old In Lalique Genesis Decanter',
        category: 'antiques',
        categoryName: 'Đồ cổ & cổ vật',
        shortDesc: 'Chai whisky mạch nha đơn cất 72 năm lâu đời nhất thế giới đặt trong bình pha lê Lalique chế tác thủ công tinh xảo, số lượng giới hạn toàn cầu.',
        startPrice: 2800000000,
        stepPrice: 50000000,
        depositAmount: 420000000,
        durationMinutes: 45,
        durationSeconds: 2700,
        featured: false,
        sellerId: 'usr-thang-6651',
        sellerName: 'Phạm Ngọc Thắng',
        sellerPaddleId: '#PD-6651',
        likedBy: [],
        baseLikes: 48,
        likesCount: 48,
        images: [
          'assets/images/macallan-genesis.webp'
        ],
        specs: {
          'Niên đại / Thời kỳ': 'Thập niên 1940 (Đóng chai 2018)',
          'Chất liệu': 'Bình pha lê Lalique thủ công Pháp, whisky 72 năm',
          'Kích thước & Trọng lượng': 'Dung tích 700 ml, nặng 2.4 kg',
          'Tình trạng bảo tồn': 'Nguyên seal 100%, hộp gỗ thủ công đầy đủ'
        },
        appraisal: {
          inspector: 'International Rare Spirits Appraisal Board',
          score: '10/10 Collector Grade A+',
          certNo: 'MAC-72-LALIQUE',
          provenance: 'Kho lưu trữ tư nhân Speyside, Scotland'
        }
      }
    ];
  }

  function shuffleArray(list) {
    let arr = list.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      let j = Math.floor(Math.random() * (i + 1));
      let tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  let _cachedInitialSeed = null;
export function buildInitialSeedBundle(forceRegenerate) {
    if (_cachedInitialSeed && !forceRegenerate) {
      return _cachedInitialSeed;
    }

    let now = Date.now();
    let rooms = getBaseRooms();
    let nonAdminBidders = getInitialUsers().filter(function (u) {
      return u.uid !== 'usr-thang-6651' && u.role !== 'admin';
    });

    // Chuẩn hóa toàn bộ phòng thuộc quyền Admin và xóa sạch dữ liệu giá/leader cũ
    for (let i = 0; i < rooms.length; i++) {
      rooms[i].sellerId = 'usr-thang-6651';
      rooms[i].sellerName = 'Phạm Ngọc Thắng';
      rooms[i].sellerPaddleId = '#PD-6651';
      rooms[i].currentPrice = rooms[i].startPrice;
      rooms[i].finalPrice = null;
      rooms[i].leaderUid = '';
      rooms[i].leaderName = '';
      rooms[i].leaderPaddleId = '';
      rooms[i].winnerUid = '';
      rooms[i].winnerName = '';
      rooms[i].winnerPaddleId = '';
      rooms[i].participantsCount = 0;
      rooms[i].startTime = null;
      rooms[i].endTime = null;
      rooms[i].status = 'WAITING';
    }

    let indices = rooms.map(function (_, idx) { return idx; });
    let shuffledIndices = shuffleArray(indices);

    // 3 phiên bất kỳ chuyển sang LIVE (không seed bid/deposit cứng)
    let liveIndices = shuffledIndices.slice(0, 3);
    let remainingIndices = shuffledIndices.slice(3);

    liveIndices.forEach(function (roomIdx, order) {
      let room = rooms[roomIdx];
      let totalMs = Math.max(600000, (Number(room.durationSeconds) || (Number(room.durationMinutes) || 30) * 60) * 1000);
      let elapsedMs = (1 + (order % 3)) * 60000;
      room.status = 'LIVE';
      room.startTime = new Date(now - elapsedMs).toISOString();
      room.endTime = new Date(now + Math.max(600000, totalMs - elapsedMs)).toISOString();
    });

    // Các phiên còn lại tự điều chỉnh thành WAITING, PENDING_APPROVAL, REJECTED và ENDED (đủ mọi trạng thái thực tế)
    let endedCount = remainingIndices.length >= 4
      ? Math.min(remainingIndices.length - 3, Math.max(2, 4))
      : remainingIndices.length;
    let endedIndices = remainingIndices.slice(0, endedCount);
    let leftoverIndices = remainingIndices.slice(endedCount);

    leftoverIndices.forEach(function (roomIdx, idx) {
      let room = rooms[roomIdx];
      room.createdAt = new Date(now - (idx + 1) * 43200000).toISOString();
      if (idx === 0 && leftoverIndices.length >= 2) {
        room.status = 'PENDING_APPROVAL';
        room.startTime = null;
        room.endTime = null;
      } else if (idx === leftoverIndices.length - 1 && leftoverIndices.length >= 3) {
        room.status = 'REJECTED';
        room.rejectionReason = 'Cần bổ sung ảnh chụp rõ số seri máy và chứng thư giám định mặt sau.';
        room.violationStatus = 'UNRESOLVED';
        room.startTime = null;
        room.endTime = null;
      } else {
        room.status = 'WAITING';
        room.startTime = null;
        room.endTime = null;
      }
    });

    let allDeposits = [];
    let allBids = [];

    // Với phiên ENDED: tạo deposit trước rồi tạo lịch sử bid CHỈ gồm các user đã ký quỹ
    endedIndices.forEach(function (roomIdx, order) {
      let room = rooms[roomIdx];
      let durationMs = Math.max(1800000, (Number(room.durationSeconds) || (Number(room.durationMinutes) || 45) * 60) * 1000);
      let dayOffset = order < 3 ? (order + 1) : (order + 5);
      let endMs = now - dayOffset * 86400000 + (order * 1800000);
      let startMs = endMs - durationMs;

      room.status = 'ENDED';
      room.settleOutcome = 'SOLD';
      room.isFullyPaid = true;
      room.settledAt = new Date(endMs).toISOString();
      room.createdAt = new Date(startMs - 43200000).toISOString();
      room.startTime = new Date(startMs).toISOString();
      room.endTime = new Date(endMs).toISOString();

      let shuffledPool = shuffleArray(nonAdminBidders);
      let depCount = shuffledPool.length >= 3 && Math.random() >= 0.4 ? 3 : Math.min(2, shuffledPool.length);
      let depositors = shuffledPool.slice(0, depCount);
      let depAmount = room.depositAmount || Math.round(room.startPrice * 0.15);

      if (depositors.length === 0) return;

      let stepPrice = Math.max(1, Number(room.stepPrice) || 1000000);
      let bidCount = depositors.length + 1 + Math.floor(Math.random() * 3); // 3..6 bids
      let roomBids = [];
      let currentAmt = Number(room.startPrice) || 0;
      let lastUid = '';

      for (let b = 0; b < bidCount; b++) {
        let bidder = null;
        if (b < depositors.length) {
          bidder = depositors[b];
        } else {
          let candidates = depositors.filter(function (u) { return u.uid !== lastUid; });
          bidder = candidates[Math.floor(Math.random() * candidates.length)] || depositors[b % depositors.length];
        }
        if (b > 0) {
          let jumpSteps = Math.random() < 0.25 ? 2 : 1;
          currentAmt += stepPrice * jumpSteps;
        }
        lastUid = bidder.uid;
        roomBids.push({
          id: 'bid-' + room.roomId + '-' + (b + 1),
          roomId: room.roomId,
          roomPin: room.roomPin,
          uid: bidder.uid,
          bidderName: bidder.fullName,
          paddleId: bidder.paddleId,
          amount: currentAmt,
          type: b % 3 === 1 ? 'AUTO' : 'MANUAL',
          timestamp: endMs - (bidCount - b) * 90000
        });
      }

      // Sắp xếp giảm dần theo giá để khớp formatBids & settleAuction (bids[0] là người thắng)
      roomBids.sort(function (a, b) { return b.amount - a.amount; });
      let winningBid = roomBids[0];

      room.currentPrice = winningBid.amount;
      room.finalPrice = winningBid.amount;
      room.leaderUid = winningBid.uid;
      room.leaderName = winningBid.bidderName;
      room.leaderPaddleId = winningBid.paddleId;
      room.winnerUid = winningBid.uid;
      room.winnerName = winningBid.bidderName;
      room.winnerPaddleId = winningBid.paddleId;
      room.finalPrice = winningBid.amount;
      room.amount = winningBid.amount;
      room.settleOutcome = 'SOLD';
      room.isFullyPaid = true;
      room.settledAt = new Date(endMs).toISOString();
      room.participantsCount = depositors.length;

      depositors.forEach(function (depUser, dIdx) {
        allDeposits.push({
          id: 'dep-' + room.roomId + '-' + (dIdx + 1),
          roomId: room.roomId,
          roomPin: room.roomPin,
          uid: depUser.uid,
          fullName: depUser.fullName,
          paddleId: depUser.paddleId,
          amount: depAmount,
          status: depUser.uid === winningBid.uid ? 'APPLIED_TO_WIN' : 'REFUNDED',
          timestamp: startMs + (dIdx + 1) * 60000
        });
      });

      for (let k = 0; k < roomBids.length; k++) {
        allBids.push(roomBids[k]);
      }
    });

    _cachedInitialSeed = {
      rooms: rooms,
      deposits: allDeposits,
      bids: allBids
    };
    return _cachedInitialSeed;
  }

export function getInitialRooms() {
    return JSON.parse(JSON.stringify(buildInitialSeedBundle(false).rooms));
  }

export function getInitialBids() {
    return JSON.parse(JSON.stringify(buildInitialSeedBundle(false).bids));
  }

export function getInitialDeposits() {
    return JSON.parse(JSON.stringify(buildInitialSeedBundle(false).deposits));
  }

export function getInitialServerRooms() {
    let baseNow = Date.now();
    return getBaseRooms().map(function (room, idx) {
      let resetRoom = Object.assign({}, room, {
        sellerId: 'usr-thang-6651',
        sellerName: 'Phạm Ngọc Thắng',
        sellerPaddleId: '#PD-6651',
        status: 'WAITING',
        createdAt: new Date(baseNow - (idx + 1) * 3600000).toISOString(),
        participantsCount: 0,
        startTime: null,
        endTime: null,
        currentPrice: room.startPrice,
        finalPrice: null,
        amount: null,
        winnerUid: '',
        winnerName: '',
        winnerPaddleId: '',
        leaderUid: '',
        leaderName: '',
        leaderPaddleId: '',
        likedBy: [],
        likesCount: room.baseLikes || 20,
        isFullyPaid: false,
        settleOutcome: null,
        settledAt: null
      });
      delete resetRoom.cancelReason;
      delete resetRoom.defaultedWinnerUid;
      return resetRoom;
    });
  }

export function getInitialNotifications() {
    return [];
  }

export function getInitialCategories() {
    return [
      { slug: 'watches', name: 'Đồng hồ cao cấp & cổ điển', count: 5, image: 'assets/images/patek_nautilus_gold.webp', desc: 'Patek Philippe, Rolex, Audemars Piguet, Vacheron Constantin' },
      { slug: 'hypercars', name: 'Siêu xe & xe cổ điển', count: 5, image: 'assets/images/gt3rs-weissach.webp', desc: 'Porsche 911 GT3 RS, Ferrari F8, Ferrari 250 GTO, Mercedes-AMG GT' },
      { slug: 'tech', name: 'Thiết bị công nghệ', count: 1, image: 'assets/images/leica-m6-titanium.webp', desc: 'Máy ảnh cơ Vintage Leica M6, thiết bị quang học, bản mẫu hiếm' },
      { slug: 'art', name: 'Tranh nghệ thuật', count: 1, image: 'assets/images/french_oil_painting.webp', desc: 'Kiệt tác hội họa ấn tượng Claude Monet, bảo chứng bảo tàng Geneva' },
      { slug: 'antiques', name: 'Đồ cổ & cổ vật', count: 2, image: 'assets/images/met-lacquer-dish.webp', desc: 'Gốm hoa lam thời Minh, bảo vật hoàng gia thế kỷ 15-18' }
    ];
  }

export function getInitialAuditLogs() {
    let now = Date.now();
    return [
      { id: 'log-1', createdAt: now - 4 * 60000, timestamp: new Date(now - 4 * 60000).toLocaleString('vi-VN'), action: 'APPROVE_ROOM', detail: 'đã duyệt phiên "Patek Philippe Nautilus 5711/1R Rose Gold 18K"', actor: 'Phạm Ngọc Thắng', targetTitle: 'Patek Philippe Nautilus 5711/1R Rose Gold 18K' },
      { id: 'log-2', createdAt: now - 12 * 60000, timestamp: new Date(now - 12 * 60000).toLocaleString('vi-VN'), action: 'DEPOSIT_ESCROW', detail: 'đã ký quỹ tham gia phiên "Patek Philippe Nautilus 5711/1R Rose Gold 18K"', actor: 'Phan Minh Tân', targetTitle: 'Patek Philippe Nautilus 5711/1R Rose Gold 18K' },
      { id: 'log-3', createdAt: now - 25 * 60000, timestamp: new Date(now - 25 * 60000).toLocaleString('vi-VN'), action: 'CREATE_ROOM', detail: 'đã tạo phiên "Bình Gốm Cổ Men Lam Triều Minh Thế Kỷ 15"', actor: 'Phạm Ngọc Thắng', targetTitle: 'Bình Gốm Cổ Men Lam Triều Minh Thế Kỷ 15' },
      { id: 'log-4', createdAt: now - 45 * 60000, timestamp: new Date(now - 45 * 60000).toLocaleString('vi-VN'), action: 'USER_LOGIN', detail: 'Đăng nhập thành công trên hệ thống quản trị', actor: 'Phạm Ngọc Thắng', isTechnical: true },
      { id: 'log-5', createdAt: now - 90 * 60000, timestamp: new Date(now - 90 * 60000).toLocaleString('vi-VN'), action: 'REJECT_ROOM', detail: 'đã từ chối phiên "Đồng hồ Cổ Thụy Sĩ 1958" (Thiếu ảnh số seri nắp lưng)', actor: 'Phạm Ngọc Thắng', targetTitle: 'Đồng hồ Cổ Thụy Sĩ 1958' }
    ];
  }

export function getInitialTransactions() {
    let now = Date.now();
    return [
      { id: 'tx-1001', type: 'TOPUP', amount: 5000000000, fee: 0, status: 'SUCCESS', method: 'Chuyển khoản Ngân hàng (Vietcombank)', desc: 'Nạp hạn mức ví đấu giá tín nhiệm', timestamp: now - 3600000 },
      { id: 'tx-1002', type: 'ESCROW_LOCK', amount: 360000000, fee: 0, status: 'LOCKED', method: 'Ký quỹ Tạm Khóa (Escrow 15%)', desc: 'Ký quỹ tham gia Lot #101 Patek Philippe 5711/1R', timestamp: now - 2400000 },
      { id: 'tx-1003', type: 'TOPUP', amount: 10000000000, fee: 0, status: 'SUCCESS', method: 'Bảo lãnh Tín dụng Geneva Private Bank', desc: 'Gia hạn cấp vốn thẻ VIP Member #PD-6651', timestamp: now - 86400000 },
      { id: 'tx-1004', type: 'ESCROW_REFUND', amount: 187500000, fee: 0, status: 'REFUNDED', method: 'Hoàn trả 100% Ký quỹ Escrow', desc: 'Hoàn cọc Lot #103 kết thúc phiên (Bảo chứng an toàn)', timestamp: now - 43200000 }
    ];
  }
