/**
 * LingoPro Health Watchdog — Pure classification, noise filtering, redaction,
 * plain-Vietnamese translation (0% technical jargon in UI copy), and AI fix prompt builder.
 * Adapted from KTN /suc-khoe-web watchdog architecture.
 */

export type WatchdogRoleBucket = 'guest' | 'student' | 'teacher' | 'admin';
export type WatchdogSeverity = 'critical' | 'error' | 'warning';
export type WatchdogGroupStatus = 'open' | 'muted' | 'resolved';
export type WatchdogInfraStatus = 'ok' | 'degraded' | 'down';

export interface WatchdogRoleDef {
  key: WatchdogRoleBucket;
  label: string;
}

export const WATCHDOG_ROLES: readonly WatchdogRoleDef[] = [
  { key: 'guest', label: 'Khách vãng lai' },
  { key: 'student', label: 'Học viên' },
  { key: 'teacher', label: 'Giáo viên' },
  { key: 'admin', label: 'Quản trị viên' },
] as const;

export const WATCHDOG_ROLE_LABEL_MAP: Record<WatchdogRoleBucket, string> = {
  guest: 'Khách vãng lai',
  student: 'Học viên',
  teacher: 'Giáo viên',
  admin: 'Quản trị viên',
};

export const WATCHDOG_INFRA_LABELS = {
  public_pages: 'Các trang chính & Phòng thi',
  database: 'Cơ sở dữ liệu Supabase',
  tracking_funnel: 'Hệ thống Tracking & Dữ liệu học',
  ai_and_security: 'Trợ lý AI & Chống nghẽn',
} as const;

export const WATCHDOG_MAX_GROUPS = 200;
export const WATCHDOG_RETENTION_DAYS = 30;
export const WATCHDOG_MUTE_HOURS = 24;

export interface WatchdogEventInput {
  explicitFingerprint?: string;
  kind?: string;
  role?: string | null;
  screenPath?: string | null;
  screenLabel?: string | null;
  endpoint?: string | null;
  method?: string | null;
  statusCode?: number | null;
  errorCode?: string | null;
  lastActionLabel?: string | null;
  rawMessage?: string | null;
  stack?: string | null;
  userAgent?: string | null;
  actorId?: string | null;
  actorLabel?: string | null;
  severity?: WatchdogSeverity;
  overridePlainTitle?: string;
  overridePlainReason?: string;
}

export interface WatchdogTranslatedEvent {
  roleBucket: WatchdogRoleBucket;
  roleLabel: string;
  plainScreen: string;
  severity: WatchdogSeverity;
  plainTitle: string;
  plainReason: string;
  repairKind: '' | 'run_patrol' | 'prune_resolved';
  repairLabel: string;
  deviceLabel: string;
}

export interface WatchdogErrorGroup {
  id: string;
  fingerprint: string;
  kind: string;
  roleBucket: WatchdogRoleBucket;
  roleLabel: string;
  severity: WatchdogSeverity;
  status: WatchdogGroupStatus;
  count: number;
  affectedActors: string[];
  affectedUsersCount: number;
  plainTitle: string;
  plainReason: string;
  plainScreen: string;
  screenPath: string;
  endpoint: string;
  method: string;
  statusCode: number;
  errorCode: string;
  lastActionLabel: string;
  lastActorLabel: string;
  deviceLabel: string;
  sampleMessage: string;
  sampleStack: string;
  repairKind: '' | 'run_patrol' | 'prune_resolved';
  repairLabel: string;
  firstSeenAt: string;
  lastSeenAt: string;
  mutedUntil?: string | null;
  resolvedAt?: string | null;
  aiPrompt?: string;
}

export interface WatchdogRoleLight {
  key: WatchdogRoleBucket;
  label: string;
  actionableCount: number;
  warningCount: number;
  status: 'ok' | 'warn' | 'err';
}

export interface WatchdogInfraLight {
  key: keyof typeof WATCHDOG_INFRA_LABELS;
  label: string;
  status: WatchdogInfraStatus;
  summary: string;
}

export interface WatchdogQuotaMeter {
  key: string;
  label: string;
  used: number;
  limit: number;
  percent: number;
  status: 'ok' | 'warn' | 'danger';
  usedLabel: string;
  limitLabel: string;
  detail: string;
}

export interface WatchdogVnuPulse {
  days: number;
  totalViews: number;
  catalogViews: number;
  practiceViews: number;
  examViews: number;
  starts: number;
  completes: number;
  explainClicks: number;
  writingEvalClicks: number;
  authUsers: number;
  guestSessions: number;
  guestSharePct: number;
  dbAssessments: number;
}

export interface WatchdogLimitGroup {
  key: string;
  title: string;
  items: Array<{ label: string; limit: string }>;
}

export interface WatchdogOverviewPayload {
  success: true;
  generatedAt: string;
  lastPatrolAt: string | null;
  tableReady: boolean;
  overallStatus: 'ok' | 'warn' | 'err';
  counts: {
    openCriticalAndError: number;
    openWarning: number;
    resolvedOrMuted: number;
    totalGroups: number;
  };
  roleLights: WatchdogRoleLight[];
  infraLights: WatchdogInfraLight[];
  quotaMeters: WatchdogQuotaMeter[];
  vnuPulse: WatchdogVnuPulse;
  groups: WatchdogErrorGroup[];
  systemLimits: readonly WatchdogLimitGroup[];
  cached?: boolean;
  stale?: boolean;
}

export const WATCHDOG_SYSTEM_LIMITS: readonly WatchdogLimitGroup[] = [
  {
    key: 'exam_rate_limits',
    title: 'Giới hạn chống nghẽn phòng thi',
    items: [
      { label: 'Chấm nộp bài thi thử VNU Bậc 3', limit: '20 lượt / phút / phiên (400 lượt / phút / mạng)' },
      { label: 'Chấm bài Viết AI VNU Bậc 3', limit: '20 lượt / phút / phiên (tối đa 15 bài AI đồng thời)' },
      { label: 'Ghi nhận sự kiện học tập', limit: '90 lượt / phút / mạng (tự khử trùng trang 15 giây)' },
      { label: 'Báo lỗi tự động về bảng Sức khỏe', limit: '30 lượt / phút / mạng (tự khử trùng 60 giây tại máy)' },
    ],
  },
  {
    key: 'exam_and_media',
    title: 'Hạn mức phòng thi & Âm thanh',
    items: [
      { label: 'Số lần nghe ở chế độ Thi thử VNU', limit: 'Tối đa 2 lần / bài nghe theo quy chế ULIS' },
      { label: 'Thời gian chờ AI chấm bài Viết', limit: '15 giây (quá hạn tự chuyển chấm theo khung điểm chuẩn)' },
      { label: 'Thời lượng bài thi lưu nháp tại máy', limit: 'Cô lập riêng theo từng chế độ Thi thử & Luyện tập' },
      { label: 'Dung lượng dữ liệu phụ mỗi sự kiện', limit: 'Tối đa 512 ký tự (không lưu nội dung nhạy cảm)' },
    ],
  },
  {
    key: 'retention_rules',
    title: 'Quy tắc tự dọn dữ liệu Sức khỏe Web',
    items: [
      { label: 'Số nhóm sự cố lưu tối đa', limit: '200 nhóm gần nhất (tự gộp lỗi giống nhau)' },
      { label: 'Nhóm lỗi đã đánh dấu Đã xong', limit: 'Tự dọn sau 30 ngày khi bấm quét kiểm tra' },
      { label: 'Nhóm lỗi đang Tạm ẩn', limit: 'Tự mở lại theo dõi sau 24 giờ nếu chưa xử lý' },
      { label: 'Dữ liệu học tập, từ vựng & điểm thi', limit: 'Giữ lâu dài, không bao giờ tự xóa' },
    ],
  },
  {
    key: 'watchdog_scope',
    title: 'Phạm vi theo dõi 24/7',
    items: [
      {
        label: 'Tự phát hiện & gom nhóm',
        limit: 'Trục trặc màn hình, đứt âm thanh phòng thi, lỗi lưu điểm, sập trang chính & chạm ngưỡng 80% hạn mức',
      },
      {
        label: 'Tự động lọc nhiễu',
        limit: 'Bỏ qua tiện ích trình duyệt, lỗi hủy tải khi đổi trang nhanh, trình duyệt nhúng cũ & máy quét tìm kiếm',
      },
    ],
  },
] as const;

const BOT_UA_RE =
  /Googlebot|bingbot|AhrefsBot|SemrushBot|Bytespider|PetalBot|MJ12bot|DotBot|YandexBot|Applebot|Baiduspider|DuckDuckBot|HeadlessChrome/i;

const NOISE_MSG_RE =
  /ResizeObserver loop|Script error\.?$|chrome-extension:\/\/|moz-extension:\/\/|safari-extension:\/\/|safari-web-extension:\/\/|AbortError|The user aborted a request|zaloJSV2|WeixinJSBridge|__gCrWeb|__crWeb|webkit\.messageHandlers|instantSearchSDKJSBridge|Java object is gone|messaging\/unsupported-browser|doesn't support the API'?s required to use the Firebase SDK|messaging\/permission-blocked|NotAllowedError.*play\(\)/i;

const LINGOPRO_API_HINT_RE = /\/api\/(vnu-bac-3|toeic|vstep|analytics|roadmap|words|srs|grammar|admin|auth|reading|listening|speaking|arena)/i;

const NETWORK_CANCEL_RE = /\b(?:Load failed|cancelled)\b/i;

/**
 * Checks whether an incoming error event is harmless browser/extension noise.
 * Preserves Load failed / Failed to fetch errors tied to LingoPro /api/ endpoints.
 */
export function isWatchdogNoiseEvent(
  rawMessage = '',
  stack = '',
  context = '',
  userAgent = '',
): boolean {
  const ua = String(userAgent || '');
  if (ua && BOT_UA_RE.test(ua)) return true;

  const msg = String(rawMessage || '');
  const stk = String(stack || '');
  const ctx = String(context || '');
  const combined = `${msg}\n${stk}\n${ctx}`;

  if (LINGOPRO_API_HINT_RE.test(combined) && NETWORK_CANCEL_RE.test(msg)) {
    return false;
  }

  if (NOISE_MSG_RE.test(msg) || NOISE_MSG_RE.test(stk)) {
    return true;
  }

  if (NETWORK_CANCEL_RE.test(msg) && !LINGOPRO_API_HINT_RE.test(combined)) {
    return true;
  }

  return false;
}

/**
 * Redacts secrets, auth tokens, emails, and Vietnamese phone numbers from diagnostic text.
 */
export function redactWatchdogDiagnostics(text: string | null | undefined, maxLen = 500): string {
  return String(text ?? '')
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [redacted]')
    .replace(/AIza[0-9A-Za-z_-]{8,}/g, '[redacted]')
    .replace(/ya29\.[0-9A-Za-z_.-]{8,}/g, '[redacted]')
    .replace(/gh[pousr]_[0-9A-Za-z_]{8,}/g, '[redacted]')
    .replace(/sb_(?:secret|publishable)_[0-9A-Za-z_-]{8,}/g, '[redacted]')
    .replace(/\bsbp_[0-9A-Za-z_-]{8,}/g, '[redacted]')
    .replace(/\bsk-[A-Za-z0-9_-]{12,}/g, '[redacted]')
    .replace(/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{4,}/g, '[redacted]')
    .replace(
      /([?&](?:token|sessionToken|access_token|refresh_token|api_key|apikey|key|secret|sig|signature|password|passcode)=)[^&\s"'#]+/gi,
      '$1[redacted]',
    )
    .replace(
      /("(?:password|passcode|token|sessionToken|secret|apiKey|botToken)"\s*:\s*)"[^"]*"/gi,
      '$1"[redacted]"',
    )
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[email]')
    .replace(/(?:\+84[\s.-]?|0)[35789]\d(?:[\s.-]?\d){7,8}\b/g, '[SĐT]')
    .replace(/\b0\d{8,10}\b/g, '[SĐT]')
    .trim()
    .slice(0, maxLen);
}

/**
 * Strips query strings and normalizes UUIDs / long IDs / dynamic exam slugs for stable fingerprinting.
 */
export function normalizeWatchdogEndpoint(raw = ''): string {
  const pathOnly = String(raw || '').trim().split('?')[0];
  if (!pathOnly) return '';
  const trimmed = pathOnly.length > 1 ? pathOnly.replace(/\/+$/, '') : pathOnly;
  return trimmed
    .replace(/\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?=\/|$)/gi, '/:id')
    .replace(/\/[0-9a-f]{24}(?=\/|$)/gi, '/:id')
    .replace(/\/\d{6,}(?=\/|$)/g, '/:id')
    .replace(/^(\/vnu-bac-3\/(?:exam|practice))\/[^/]+$/i, '$1/:examId')
    .replace(/^(\/vstep\/exam)\/[^/]+$/i, '$1/:examId')
    .replace(/^(\/toeic\/exam)\/[^/]+$/i, '$1/:examId')
    .replace(/^(\/practice\/listening)\/[^/]+$/i, '$1/:videoId')
    .replace(/^(\/student\/speaking\/topics)\/[^/]+$/i, '$1/:topicId');
}

export function resolveRoleBucket(input: {
  role?: string | null;
  screenPath?: string | null;
  endpoint?: string | null;
}): WatchdogRoleBucket {
  const rawRole = String(input.role || '').trim().toLowerCase();
  if (rawRole === 'admin' || rawRole === 'super_admin') return 'admin';
  if (rawRole === 'teacher') return 'teacher';
  if (rawRole === 'student' || rawRole === 'learner' || rawRole === 'user') return 'student';
  if (rawRole === 'guest') return 'guest';

  const path = `${input.screenPath || ''} ${input.endpoint || ''}`.toLowerCase();
  if (path.includes('/admin')) return 'admin';
  if (path.includes('/teacher')) return 'teacher';
  return 'guest';
}

export function resolvePlainScreenName(rawPath = '', customLabel = ''): string {
  const cleanCustom = scrubVisibleJargon(sanitizeUiText(customLabel, 60));
  if (cleanCustom && !/[\/_{}]/.test(cleanCustom)) return cleanCustom;

  const p = String(rawPath || '').split('?')[0].toLowerCase();
  if (p === '/' || p === '/landing') return 'Trang chủ';
  if (p.startsWith('/auth')) return 'Màn hình Đăng nhập';
  if (p.startsWith('/vnu-bac-3/exam')) return 'Phòng thi thử VNU Bậc 3';
  if (p.startsWith('/vnu-bac-3/practice')) return 'Phòng luyện tập VNU Bậc 3';
  if (p.startsWith('/vnu-bac-3')) return 'Danh mục đề VNU Bậc 3';
  if (p.startsWith('/vstep/exam')) return 'Phòng thi VSTEP';
  if (p.startsWith('/vstep/speaking')) return 'Phòng luyện nói VSTEP';
  if (p.startsWith('/vstep')) return 'Danh mục đề VSTEP';
  if (p.startsWith('/toeic/exam')) return 'Phòng thi TOEIC';
  if (p.startsWith('/toeic/learn')) return 'Trang lý thuyết TOEIC';
  if (p.startsWith('/toeic/speaking')) return 'Phòng luyện nói TOEIC';
  if (p.startsWith('/toeic')) return 'Trang luyện thi TOEIC';
  if (p.startsWith('/practice/listening')) return 'Trang Luyện nghe video';
  if (p.startsWith('/practice/daily-reading')) return 'Trang Bài đọc hàng ngày';
  if (p.startsWith('/practice/reading-library') || p.startsWith('/practice/pack-reading')) {
    return 'Thư viện bài đọc';
  }
  if (p.startsWith('/practice/verb-drill')) return 'Bài tập chọn nhanh A-B-C-D';
  if (p.startsWith('/practice/games')) return 'Đấu trường trò chơi';
  if (p.startsWith('/review')) return 'Phiên ôn tập từ vựng';
  if (p.startsWith('/flashcard')) return 'Trang học thẻ từ vựng';
  if (p.startsWith('/grammar')) return 'Trang lộ trình ngữ pháp';
  if (p.startsWith('/student/speaking')) return 'Phòng luyện nói phản xạ';
  if (p.startsWith('/student/vault')) return 'Kho từ vựng cá nhân';
  if (p.startsWith('/student/leaderboard')) return 'Bảng xếp hạng';
  if (p.startsWith('/student')) return 'Bảng học tập học viên';
  if (p.startsWith('/teacher')) return 'Khu vực giáo viên';
  if (p.startsWith('/admin/analytics')) return 'Trang thống kê tính năng';
  if (p.startsWith('/admin/crm')) return 'Trang quản lý học viên';
  if (p.startsWith('/admin/billing')) return 'Trang đơn hàng & học phí';
  if (p.startsWith('/admin/health') || p.startsWith('/suc-khoe-web')) return 'Bảng Sức Khỏe Web';
  if (p.startsWith('/admin')) return 'Khu vực quản trị';
  if (p.startsWith('/library')) return 'Thư viện chủ đề từ vựng';
  if (p.startsWith('/dictionary')) return 'Trang tra từ điển';
  if (p.startsWith('/import')) return 'Trang tự nạp từ vựng';
  if (p.startsWith('/journey')) return 'Lộ trình học tổng hợp';
  return 'Trang học LingoPro';
}

export function summarizeDeviceLabel(ua = ''): string {
  const s = String(ua || '');
  if (!s) return '';
  if (/iPhone/i.test(s)) return 'iPhone';
  if (/iPad/i.test(s)) return 'iPad';
  if (/Android/i.test(s)) return 'Android';
  if (/Windows/i.test(s)) return 'Máy tính Windows';
  if (/Macintosh|Mac OS/i.test(s)) return 'Máy tính Mac';
  return '';
}

function sanitizeUiText(text: string | null | undefined, maxLen = 180): string {
  return String(text ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\b(?:https?:\/\/\S+|\/api\/\S+)\b/gi, '')
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[email]')
    .replace(/(?:\+84[\s.-]?|0)[35789]\d(?:[\s.-]?\d){7,8}\b/g, '[SĐT]')
    .replace(/\b0\d{8,10}\b/g, '[SĐT]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

/**
 * Strips raw technical jargon so owner-facing titles and reasons stay plain Vietnamese.
 */
export function scrubVisibleJargon(text: string | null | undefined): string {
  return String(text ?? '')
    .replace(/\bhttps?\b/gi, 'kết nối')
    .replace(/\bjson\b/gi, 'dữ liệu')
    .replace(/\bapi\b/gi, 'máy chủ')
    .replace(/\bwebhook\b/gi, 'cổng nhận tin')
    .replace(/\bsql\b/gi, 'kho dữ liệu')
    .replace(/\bexceptions?\b/gi, 'lỗi')
    .replace(/\bstack(?:\s*trace)?\b/gi, 'nhật ký')
    .replace(/\bundefined\b/gi, 'dữ liệu trống')
    .replace(/\bnull\b/gi, 'trống')
    .replace(/\s+/g, ' ')
    .trim();
}

export function translateToPlainVietnamese(event: WatchdogEventInput = {}): WatchdogTranslatedEvent {
  const kind = String(event.kind || 'client_error').toLowerCase();
  const roleBucket = resolveRoleBucket(event);
  const roleLabel = WATCHDOG_ROLE_LABEL_MAP[roleBucket];
  const plainScreen = resolvePlainScreenName(
    event.screenPath || event.endpoint || '',
    event.screenLabel || '',
  );
  const actionHint = scrubVisibleJargon(sanitizeUiText(event.lastActionLabel || '', 60));
  const statusCode = Number(event.statusCode || 0);
  const endpoint = String(event.endpoint || event.screenPath || '').toLowerCase();
  const deviceLabel = summarizeDeviceLabel(event.userAgent || '');

  let severity: WatchdogSeverity = event.severity ?? 'error';
  let plainTitle = `${roleLabel} gặp trục trặc ở ${plainScreen}`;
  let plainReason = `Một thao tác tại ${plainScreen} chưa hoàn tất như bình thường.`;
  let repairKind: '' | 'run_patrol' | 'prune_resolved' = '';
  let repairLabel = '';

  if (kind === 'probe_down') {
    severity = 'critical';
    plainTitle = `${plainScreen} đang không mở được`;
    plainReason = 'Lượt quét kiểm tra tự động phát hiện người học có thể không tải được màn hình này.';
    repairKind = 'run_patrol';
    repairLabel = 'Quét kiểm tra lại ngay';
  } else if (kind === 'audio_error') {
    severity = 'error';
    plainTitle = `${roleLabel} không nghe được âm thanh ở ${plainScreen}`;
    plainReason = 'Tệp nghe bị chậm tải, lỗi đường truyền hoặc không sẵn sàng khi người học bấm phát.';
  } else if (kind === 'chunk_load') {
    severity = 'warning';
    plainTitle = `${roleLabel} đang mở bản cũ khi trang vừa cập nhật`;
    plainReason = 'Trình duyệt còn giữ bộ nhớ tạm cũ sau đợt nâng cấp nên tải thiếu một phần giao diện.';
  } else if (kind === 'network_timeout') {
    severity = 'warning';
    plainTitle = `${roleLabel} bị gián đoạn kết nối mạng tại ${plainScreen}`;
    plainReason = actionHint
      ? `Đường truyền bị ngắt tạm thời ngay khi bấm "${actionHint}".`
      : `Kết nối từ thiết bị của ${roleLabel.toLowerCase()} tới hệ thống bị chậm hoặc rớt tạm thời.`;
  } else if (kind === 'quota_high') {
    severity = event.severity === 'critical' ? 'critical' : 'error';
    plainTitle = scrubVisibleJargon(
      sanitizeUiText(event.overridePlainTitle || 'Hạn mức lưu trữ sắp đạt giới hạn an toàn', 140),
    );
    plainReason = scrubVisibleJargon(
      sanitizeUiText(
        event.overridePlainReason || 'Mức sử dụng đã vượt 80% giới hạn gói hiện tại, nên dọn bớt hoặc nâng cấp sớm.',
        180,
      ),
    );
    repairKind = 'prune_resolved';
    repairLabel = 'Dọn mục cũ đã xong';
  } else if (kind === 'server_500' || statusCode >= 500) {
    severity = statusCode === 503 && endpoint.includes('/auth') ? 'critical' : 'error';
    if (endpoint.includes('/vnu-bac-3/submit') || endpoint.includes('/toeic/submit') || endpoint.includes('/vstep/submit')) {
      severity = 'critical';
      plainTitle = `${roleLabel} gặp lỗi khi nộp bài tại ${plainScreen}`;
      plainReason = 'Hệ thống chấm điểm hoặc lưu kết quả tạm thời không phản hồi khi người học nộp bài.';
    } else if (endpoint.includes('/writing-eval')) {
      plainTitle = `${roleLabel} chưa chấm được bài viết ở ${plainScreen}`;
      plainReason = 'Dịch vụ chấm điểm bài viết gặp gián đoạn tạm thời hoặc phản hồi quá chậm.';
    } else if (endpoint.includes('/explain')) {
      plainTitle = `${roleLabel} chưa mở được giải thích câu hỏi ở ${plainScreen}`;
      plainReason = 'Hệ thống chưa lấy được nội dung giải thích khi người học yêu cầu.';
    } else if (endpoint.includes('/vnu-bac-3/test') || endpoint.includes('/toeic/test') || endpoint.includes('/vstep/test')) {
      severity = 'critical';
      plainTitle = `${roleLabel} không tải được đề thi tại ${plainScreen}`;
      plainReason = 'Hệ thống nạp đề thi gặp sự cố nên màn hình làm bài chưa mở ra được.';
    } else if (endpoint.includes('/analytics/event')) {
      severity = 'warning';
      plainTitle = 'Hệ thống ghi nhận số liệu học tập phản hồi lỗi';
      plainReason = 'Số liệu lượt xem hoặc hoàn thành bài có thể bị thiếu tạm thời nhưng việc học vẫn chạy bình thường.';
    } else {
      plainTitle = `${roleLabel} gặp sự cố hệ thống ở ${plainScreen}`;
      plainReason = actionHint
        ? `Máy chủ tạm thời không xử lý xong khi người dùng bấm "${actionHint}".`
        : 'Máy chủ tạm thời không xử lý được yêu cầu tại màn hình này.';
    }
  } else if (kind === 'ui_crash') {
    severity = 'critical';
    plainTitle = `${roleLabel} bị đứng màn hình ở ${plainScreen}`;
    plainReason = actionHint
      ? `Giao diện gặp trục trặc đột ngột sau khi người dùng bấm "${actionHint}".`
      : `Giao diện tại ${plainScreen} gặp lỗi hiển thị và cần tải lại trang.`;
  } else {
    severity = 'warning';
    plainTitle = `${roleLabel} gặp cảnh báo nhỏ ở ${plainScreen}`;
    plainReason = actionHint
      ? `Phát sinh lỗi nhỏ trong lúc thao tác "${actionHint}".`
      : `Ghi nhận sự cố nhỏ trên trình duyệt của ${roleLabel.toLowerCase()} tại ${plainScreen}.`;
  }

  if (event.overridePlainTitle) {
    plainTitle = scrubVisibleJargon(sanitizeUiText(event.overridePlainTitle, 140)) || plainTitle;
  }
  if (event.overridePlainReason) {
    plainReason = scrubVisibleJargon(sanitizeUiText(event.overridePlainReason, 180)) || plainReason;
  }

  return {
    roleBucket,
    roleLabel,
    plainScreen,
    severity,
    plainTitle,
    plainReason,
    repairKind,
    repairLabel,
    deviceLabel,
  };
}

function resolveSuspectedModules(group: Pick<WatchdogErrorGroup, 'screenPath' | 'endpoint' | 'kind'>): string[] {
  const target = `${group.screenPath || ''} ${group.endpoint || ''}`.toLowerCase();
  const files: string[] = [];
  if (target.includes('vnu-bac-3')) {
    files.push('src/components/vnu-bac-3/VnuExamRoom.tsx');
    if (group.kind === 'audio_error') files.push('src/components/vnu-bac-3/VnuAudioPlayer.tsx');
    if (target.includes('submit')) files.push('src/app/api/vnu-bac-3/submit/route.ts');
    if (target.includes('writing-eval')) files.push('src/app/api/vnu-bac-3/writing-eval/route.ts');
    if (target.includes('explain')) files.push('src/app/api/vnu-bac-3/explain/route.ts');
    if (target.includes('test')) files.push('src/app/api/vnu-bac-3/test/route.ts');
  } else if (target.includes('toeic')) {
    files.push('src/app/toeic/exam/[examId]/page.tsx');
  } else if (target.includes('vstep')) {
    files.push('src/app/vstep/exam/[examId]/page.tsx');
  } else if (target.includes('analytics')) {
    files.push('src/app/api/analytics/event/route.ts', 'src/lib/feature-analytics.ts');
  } else if (target.includes('admin/health') || target.includes('watchdog')) {
    files.push('src/app/admin/health/page.tsx', 'src/lib/health-watchdog-server.ts');
  }
  return files;
}

function formatVnTimestamp(iso: string | null | undefined): string {
  if (!iso) return 'N/A';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'N/A';
  return d.toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

/**
 * Generates a redacted, technically complete prompt for pasting straight into an AI coding agent.
 */
export function buildAiFixPrompt(group: WatchdogErrorGroup): string {
  const suspected = resolveSuspectedModules(group);
  const lines = [
    `[LingoPro Watchdog Bug Report]`,
    `Title: ${group.plainTitle}`,
    `Severity: ${group.severity} | Status: ${group.status} | Role: ${group.roleBucket}`,
    `Fingerprint: ${group.fingerprint}`,
    `Kind: ${group.kind} | Code: ${group.errorCode || 'N/A'} | HTTP: ${group.statusCode || 0}`,
    `Screen: ${group.screenPath || 'N/A'} (${group.plainScreen})`,
    `Endpoint: ${group.method ? `${group.method} ` : ''}${group.endpoint || 'N/A'}`,
    `Occurrences: ${group.count} | Affected actors: ${group.affectedUsersCount}`,
    `Last seen (GMT+7): ${formatVnTimestamp(group.lastSeenAt)}`,
    group.lastActionLabel ? `Last user action: ${group.lastActionLabel}` : '',
    group.deviceLabel ? `Device: ${group.deviceLabel}` : '',
    suspected.length > 0 ? `Suspected files: ${suspected.join(', ')}` : '',
    group.sampleMessage ? `Message: ${redactWatchdogDiagnostics(group.sampleMessage, 320)}` : '',
    group.sampleStack ? `Stack:\n${redactWatchdogDiagnostics(group.sampleStack, 600)}` : '',
    `Task: Reproduce root cause from suspected files, fix with minimal diff, add/update regression test, run npx tsc --noEmit and npm run build.`,
  ].filter(Boolean);

  return lines.join('\n');
}
