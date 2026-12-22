import rawBank from '@/data/arena-word-bank.json';
import type { ArenaWordItem, DifficultyTier } from './types';

interface RawBankJson {
  items: ArenaWordItem[];
  bonusWords: string[];
}

const parsed = rawBank as RawBankJson;

// Curated C2 / Grandmaster words to guarantee deep Tier 5 challenge
const EXTRA_TIER5_WORDS: ArenaWordItem[] = [
  { id: 'c2-ubiquitous', word: 'ubiquitous', displayWord: 'ubiquitous', translation: 'có mặt ở khắp mọi nơi', ipa: '/juːˈbɪk.wɪ.təs/', pos: 'adj', example: 'Smartphones have become ubiquitous in modern workplaces.', topic: 'C2 Academic', cefr: 'C2', tier: 5 },
  { id: 'c2-ephemeral', word: 'ephemeral', displayWord: 'ephemeral', translation: 'phù du, ngắn ngủi', ipa: '/ɪˈfem.ər.əl/', pos: 'adj', example: 'Online viral trends are often ephemeral.', topic: 'C2 Academic', cefr: 'C2', tier: 5 },
  { id: 'c2-pragmatic', word: 'pragmatic', displayWord: 'pragmatic', translation: 'thực tế, thực dụng', ipa: '/præɡˈmæt.ɪk/', pos: 'adj', example: 'The board took a pragmatic approach to cost reduction.', topic: 'C2 Business', cefr: 'C2', tier: 5 },
  { id: 'c2-mitigate', word: 'mitigate', displayWord: 'mitigate', translation: 'giảm nhẹ, làm dịu bớt', ipa: '/ˈmɪt.ɪ.ɡeɪt/', pos: 'verb', example: 'Diversifying suppliers helps mitigate supply-chain risks.', topic: 'C2 Business', cefr: 'C2', tier: 5 },
  { id: 'c2-ambiguous', word: 'ambiguous', displayWord: 'ambiguous', translation: 'mơ hồ, đa nghĩa', ipa: '/æmˈbɪɡ.ju.əs/', pos: 'adj', example: 'Ambiguous contract clauses often trigger disputes.', topic: 'C2 Legal', cefr: 'C2', tier: 5 },
  { id: 'c2-coherent', word: 'coherent', displayWord: 'coherent', translation: 'mạch lạc, chặt chẽ', ipa: '/kəʊˈhɪə.rənt/', pos: 'adj', example: 'She delivered a coherent strategy for market expansion.', topic: 'C2 Academic', cefr: 'C2', tier: 5 },
  { id: 'c2-discrepancy', word: 'discrepancy', displayWord: 'discrepancy', translation: 'sự chênh lệch, bất nhất', ipa: '/dɪˈskrep.ən.si/', pos: 'noun', example: 'Auditors flagged a discrepancy in the quarterly ledger.', topic: 'C2 Finance', cefr: 'C2', tier: 5 },
  { id: 'c2-unanimous', word: 'unanimous', displayWord: 'unanimous', translation: 'nhất trí hoàn toàn', ipa: '/juːˈnæn.ɪ.məs/', pos: 'adj', example: 'The committee reached a unanimous verdict.', topic: 'C2 Governance', cefr: 'C2', tier: 5 },
  { id: 'c2-expedite', word: 'expedite', displayWord: 'expedite', translation: 'xúc tiến, đẩy nhanh', ipa: '/ˈek.spə.daɪt/', pos: 'verb', example: 'Courier upgrades will expedite customs clearance.', topic: 'C2 Logistics', cefr: 'C2', tier: 5 },
  { id: 'c2-stringent', word: 'stringent', displayWord: 'stringent', translation: 'nghiêm ngặt, khắt khe', ipa: '/ˈstrɪn.dʒənt/', pos: 'adj', example: 'Pharmaceutical labs enforce stringent quality controls.', topic: 'C2 Regulation', cefr: 'C2', tier: 5 },
  { id: 'c2-lucrative', word: 'lucrative', displayWord: 'lucrative', translation: 'sinh lời cao, béo bở', ipa: '/ˈluː.krə.tɪv/', pos: 'adj', example: 'Securing the enterprise contract proved lucrative.', topic: 'C2 Business', cefr: 'C2', tier: 5 },
  { id: 'c2-alleviate', word: 'alleviate', displayWord: 'alleviate', translation: 'làm giảm bớt (gánh nặng)', ipa: '/əˈliː.vi.eɪt/', pos: 'verb', example: 'Automation helped alleviate administrative bottlenecks.', topic: 'C2 Operations', cefr: 'C2', tier: 5 },
  { id: 'c2-scrupulous', word: 'scrupulous', displayWord: 'scrupulous', translation: 'tỉ mỉ, liêm chính', ipa: '/ˈskruː.pjə.ləs/', pos: 'adj', example: 'Scrupulous attention to detail prevented compliance fines.', topic: 'C2 Ethics', cefr: 'C2', tier: 5 },
  { id: 'c2-obsolete', word: 'obsolete', displayWord: 'obsolete', translation: 'lỗi thời, hết dùng', ipa: '/ˌɒb.səˈliːt/', pos: 'adj', example: 'Legacy hardware quickly becomes obsolete.', topic: 'C2 Tech', cefr: 'C2', tier: 5 },
  { id: 'c2-tenacious', word: 'tenacious', displayWord: 'tenacious', translation: 'kiên trì, bền bỉ', ipa: '/təˈneɪ.ʃəs/', pos: 'adj', example: 'Tenacious negotiation secured favorable terms.', topic: 'C2 Leadership', cefr: 'C2', tier: 5 },
  { id: 'c2-culminate', word: 'culminate', displayWord: 'culminate', translation: 'lên đến đỉnh điểm, kết lại bằng', ipa: '/ˈkʌl.mɪ.neɪt/', pos: 'verb', example: 'Months of R&D culminated in a patent filing.', topic: 'C2 Research', cefr: 'C2', tier: 5 },
];

export const ARENA_WORD_BANK: ArenaWordItem[] = [...parsed.items, ...EXTRA_TIER5_WORDS];

// Common 3-5 letter English words + full curriculum bonus list for WordCrush Bonus & Word Chain
const EXTRA_DICT_WORDS = [
  'ace', 'act', 'add', 'age', 'aid', 'aim', 'air', 'all', 'and', 'ant', 'any', 'ape', 'arc', 'are', 'arm', 'art', 'ash', 'ask', 'ate',
  'bad', 'bag', 'ban', 'bar', 'bat', 'bay', 'bed', 'bee', 'beg', 'bet', 'bid', 'big', 'bin', 'bit', 'bow', 'box', 'boy', 'bud', 'bug', 'bus', 'but', 'buy',
  'cab', 'can', 'cap', 'car', 'cat', 'cob', 'cod', 'cog', 'cop', 'cot', 'cow', 'cry', 'cub', 'cud', 'cue', 'cup', 'cur', 'cut',
  'dab', 'dad', 'dam', 'day', 'den', 'dew', 'did', 'die', 'dig', 'dim', 'din', 'dip', 'doe', 'dog', 'dot', 'dry', 'dub', 'due', 'dug', 'duo', 'dye',
  'ear', 'eat', 'ebb', 'eel', 'egg', 'ego', 'elf', 'elk', 'elm', 'end', 'era', 'eve', 'eye',
  'fab', 'fad', 'fan', 'far', 'fat', 'fax', 'fed', 'fee', 'few', 'fig', 'fin', 'fir', 'fit', 'fix', 'fly', 'foe', 'fog', 'for', 'fox', 'fry', 'fun', 'fur',
  'gab', 'gag', 'gap', 'gas', 'gel', 'gem', 'get', 'gig', 'gin', 'god', 'got', 'gum', 'gun', 'gut', 'guy', 'gym',
  'had', 'ham', 'has', 'hat', 'hay', 'hem', 'hen', 'her', 'hew', 'hex', 'hey', 'hid', 'him', 'hip', 'his', 'hit', 'hob', 'hod', 'hog', 'hop', 'hot', 'how', 'hub', 'hue', 'hug', 'hum', 'hut',
  'ice', 'icy', 'ill', 'imp', 'ink', 'inn', 'ion', 'ire', 'irk', 'ivy',
  'jab', 'jag', 'jam', 'jar', 'jaw', 'jay', 'jet', 'jig', 'job', 'jog', 'jot', 'joy', 'jug', 'jut',
  'keg', 'ken', 'key', 'kid', 'kin', 'kit',
  'lab', 'lac', 'lad', 'lag', 'lap', 'law', 'lax', 'lay', 'lea', 'led', 'leg', 'let', 'lid', 'lie', 'lip', 'lit', 'lob', 'log', 'lot', 'low', 'lug', 'lye',
  'mad', 'mag', 'man', 'map', 'mar', 'mat', 'maw', 'max', 'may', 'men', 'met', 'mew', 'mid', 'mix', 'mob', 'mod', 'mom', 'mop', 'mow', 'mud', 'mug', 'mum',
  'nab', 'nag', 'nap', 'nay', 'net', 'new', 'nib', 'nil', 'nip', 'nit', 'nod', 'nor', 'not', 'now', 'nub', 'nun', 'nut',
  'oak', 'oar', 'oat', 'odd', 'ode', 'off', 'oft', 'ohm', 'oil', 'old', 'one', 'opt', 'orb', 'ore', 'our', 'out', 'ova', 'owe', 'owl', 'own',
  'pad', 'pal', 'pan', 'pap', 'par', 'pat', 'paw', 'pay', 'pea', 'peg', 'pen', 'pep', 'per', 'pet', 'pew', 'pie', 'pig', 'pin', 'pit', 'ply', 'pod', 'pop', 'pot', 'pow', 'pro', 'pry', 'pub', 'pug', 'pun', 'pup', 'pus', 'put',
  'rag', 'ram', 'ran', 'rap', 'rat', 'raw', 'ray', 'red', 'ref', 'rep', 'rib', 'rid', 'rig', 'rim', 'rip', 'rob', 'rod', 'roe', 'rot', 'row', 'rub', 'rug', 'rum', 'run', 'rut', 'rye',
  'sac', 'sad', 'sag', 'sap', 'sat', 'saw', 'say', 'sea', 'see', 'set', 'sew', 'she', 'shy', 'sin', 'sip', 'sir', 'sit', 'six', 'ski', 'sky', 'sly', 'sob', 'sod', 'son', 'sop', 'sot', 'sow', 'soy', 'spa', 'spy', 'sty', 'sub', 'sue', 'sum', 'sun', 'sup',
  'tab', 'tad', 'tag', 'tan', 'tap', 'tar', 'tat', 'tax', 'tea', 'ted', 'tee', 'ten', 'the', 'thy', 'tic', 'tie', 'tin', 'tip', 'toe', 'tog', 'ton', 'too', 'top', 'tot', 'tow', 'toy', 'try', 'tub', 'tug', 'tun', 'two',
  'urn', 'use',
  'van', 'vat', 'vet', 'vex', 'via', 'vie', 'vow',
  'wad', 'wag', 'wan', 'war', 'was', 'wax', 'way', 'web', 'wed', 'wee', 'wet', 'who', 'why', 'wig', 'win', 'wit', 'woe', 'wok', 'won', 'woo', 'wow',
  'yak', 'yam', 'yap', 'yaw', 'yea', 'yes', 'yet', 'yew', 'yin', 'you', 'yow',
  'zap', 'zed', 'zen', 'zig', 'zip', 'zit', 'zoo',
  'able', 'acid', 'aged', 'also', 'area', 'army', 'away', 'baby', 'back', 'ball', 'band', 'bank', 'base', 'bath', 'bear', 'beat', 'been', 'beer', 'bell', 'belt', 'best', 'bill', 'bird', 'blow', 'blue', 'boat', 'body', 'bomb', 'bond', 'bone', 'book', 'boom', 'born', 'boss', 'both', 'bowl', 'bulk', 'burn', 'bush', 'busy',
  'call', 'calm', 'came', 'camp', 'card', 'care', 'case', 'cash', 'cast', 'cell', 'chat', 'chip', 'city', 'club', 'coal', 'coat', 'code', 'cold', 'come', 'cook', 'cool', 'cope', 'copy', 'core', 'cost', 'crew', 'crop',
  'dark', 'data', 'date', 'dawn', 'days', 'dead', 'deal', 'dean', 'dear', 'debt', 'deep', 'deny', 'desk', 'dial', 'diet', 'disc', 'disk', 'does', 'done', 'door', 'dose', 'down', 'draw', 'drew', 'drop', 'drug', 'dual', 'duke', 'dust', 'duty',
  'each', 'earn', 'ease', 'east', 'easy', 'edge', 'else', 'even', 'ever', 'evil', 'exit', 'face', 'fact', 'fail', 'fair', 'fall', 'farm', 'fast', 'fate', 'fear', 'feed', 'feel', 'feet', 'fell', 'felt', 'file', 'fill', 'film', 'find', 'fine', 'fire', 'firm', 'fish', 'five', 'flat', 'flow', 'food', 'foot', 'ford', 'form', 'fort', 'four', 'free', 'from', 'fuel', 'full', 'fund',
  'gain', 'game', 'gate', 'gave', 'gear', 'gene', 'gift', 'girl', 'give', 'glad', 'goal', 'goes', 'gold', 'golf', 'gone', 'good', 'gray', 'grew', 'grey', 'grow', 'gulf',
  'hair', 'half', 'hall', 'hand', 'hang', 'hard', 'harm', 'hate', 'have', 'head', 'hear', 'heat', 'held', 'hell', 'help', 'here', 'hero', 'high', 'hill', 'hire', 'hold', 'hole', 'holy', 'home', 'hope', 'host', 'hour', 'huge', 'hung', 'hunt', 'hurt',
  'idea', 'inch', 'into', 'iron', 'item', 'jack', 'jane', 'jean', 'john', 'join', 'jump', 'jury', 'just',
  'keen', 'keep', 'kent', 'kept', 'kick', 'kill', 'kind', 'king', 'knee', 'knew', 'know', 'lack', 'lady', 'laid', 'lake', 'land', 'lane', 'last', 'late', 'lead', 'left', 'less', 'life', 'lift', 'like', 'line', 'link', 'list', 'live', 'load', 'loan', 'lock', 'logo', 'long', 'look', 'lord', 'lose', 'loss', 'lost', 'love', 'luck',
  'made', 'mail', 'main', 'make', 'male', 'many', 'mark', 'mass', 'matt', 'meal', 'mean', 'meat', 'meet', 'menu', 'mere', 'mike', 'mile', 'milk', 'mill', 'mind', 'mine', 'miss', 'mode', 'mood', 'moon', 'more', 'most', 'move', 'much', 'must',
  'name', 'navy', 'near', 'neck', 'need', 'news', 'next', 'nice', 'nick', 'nine', 'none', 'nose', 'note', 'okay', 'once', 'only', 'onto', 'open', 'oral', 'over',
  'pace', 'pack', 'page', 'paid', 'pain', 'pair', 'palm', 'park', 'part', 'pass', 'past', 'path', 'peak', 'pick', 'pink', 'pipe', 'plan', 'play', 'plot', 'plug', 'plus', 'poll', 'pool', 'poor', 'port', 'post', 'pull', 'pure', 'push',
  'race', 'rail', 'rain', 'rank', 'rare', 'rate', 'read', 'real', 'rear', 'rely', 'rent', 'rest', 'rice', 'rich', 'ride', 'ring', 'rise', 'risk', 'road', 'rock', 'role', 'roll', 'roof', 'room', 'root', 'rose', 'rule', 'rush', 'ruth',
  'safe', 'said', 'sake', 'sale', 'salt', 'same', 'sand', 'save', 'seat', 'seed', 'seek', 'seem', 'seen', 'self', 'sell', 'send', 'sent', 'sept', 'ship', 'shop', 'shot', 'show', 'shut', 'sick', 'side', 'sign', 'site', 'size', 'skin', 'slip', 'slow', 'snow', 'soft', 'soil', 'sold', 'sole', 'some', 'song', 'soon', 'sort', 'soul', 'spot', 'star', 'stay', 'step', 'stop', 'such', 'suit', 'sure',
  'take', 'tale', 'talk', 'tall', 'tank', 'tape', 'task', 'team', 'tech', 'tell', 'tend', 'term', 'test', 'text', 'than', 'that', 'them', 'then', 'they', 'thin', 'this', 'thus', 'till', 'time', 'tiny', 'told', 'toll', 'tone', 'tony', 'took', 'tool', 'tour', 'town', 'tree', 'trip', 'true', 'tune', 'turn', 'twin', 'type',
  'unit', 'upon', 'used', 'user', 'vary', 'vast', 'very', 'vice', 'view', 'vote', 'wage', 'wait', 'wake', 'walk', 'wall', 'want', 'ward', 'warm', 'wash', 'wave', 'ways', 'weak', 'wear', 'week', 'well', 'went', 'were', 'west', 'what', 'when', 'whom', 'wide', 'wife', 'wild', 'will', 'wind', 'wine', 'wing', 'wire', 'wise', 'wish', 'with', 'wood', 'word', 'wore', 'work', 'yard', 'yeah', 'year', 'your', 'zero', 'zone',
];

export const VALID_ENGLISH_WORDS: Set<string> = new Set([
  ...parsed.bonusWords,
  ...EXTRA_TIER5_WORDS.map((w) => w.word),
  ...EXTRA_DICT_WORDS,
]);

export function getWordsForTier(tier: DifficultyTier, minCount = 24): ArenaWordItem[] {
  const exact = ARENA_WORD_BANK.filter((w) => w.tier === tier);
  if (exact.length >= minCount) return exact;
  const near = ARENA_WORD_BANK.filter((w) => Math.abs(w.tier - tier) <= 1);
  if (near.length >= minCount) return near;
  return ARENA_WORD_BANK;
}

export interface SynonymClashItem {
  id: string;
  tier: DifficultyTier;
  mode: 'synonym' | 'antonym' | 'false_friend';
  promptWord: string;
  promptVi: string;
  questionLabel: string;
  options: string[];
  answer: string;
  explanation: string;
}

export const SYNONYM_CLASH_BANK: SynonymClashItem[] = [
  // Tier 1
  { id: 'sc-1-1', tier: 1, mode: 'synonym', promptWord: 'happy', promptVi: 'vui vẻ', questionLabel: 'Chọn từ ĐỒNG NGHĨA với:', options: ['joyful', 'angry', 'heavy', 'silent'], answer: 'joyful', explanation: 'happy = joyful (vui vẻ, hân hoan).' },
  { id: 'sc-1-2', tier: 1, mode: 'antonym', promptWord: 'fast', promptVi: 'nhanh', questionLabel: 'Chọn từ TRÁI NGHĨA với:', options: ['slow', 'quick', 'bright', 'tall'], answer: 'slow', explanation: 'fast (nhanh) trái nghĩa với slow (chậm).' },
  { id: 'sc-1-3', tier: 1, mode: 'synonym', promptWord: 'big', promptVi: 'to lớn', questionLabel: 'Chọn từ ĐỒNG NGHĨA với:', options: ['large', 'tiny', 'short', 'cold'], answer: 'large', explanation: 'big ≈ large (to lớn).' },
  { id: 'sc-1-4', tier: 1, mode: 'antonym', promptWord: 'cheap', promptVi: 'rẻ', questionLabel: 'Chọn từ TRÁI NGHĨA với:', options: ['expensive', 'clean', 'easy', 'fresh'], answer: 'expensive', explanation: 'cheap (rẻ) ↔ expensive (đắt đỏ).' },
  { id: 'sc-1-5', tier: 1, mode: 'synonym', promptWord: 'begin', promptVi: 'bắt đầu', questionLabel: 'Chọn từ ĐỒNG NGHĨA với:', options: ['start', 'finish', 'forget', 'sleep'], answer: 'start', explanation: 'begin = start (bắt đầu).' },
  { id: 'sc-1-6', tier: 1, mode: 'antonym', promptWord: 'early', promptVi: 'sớm', questionLabel: 'Chọn từ TRÁI NGHĨA với:', options: ['late', 'soon', 'calm', 'near'], answer: 'late', explanation: 'early (sớm) ↔ late (muộn).' },
  // Tier 2
  { id: 'sc-2-1', tier: 2, mode: 'synonym', promptWord: 'assist', promptVi: 'hỗ trợ', questionLabel: 'Chọn từ ĐỒNG NGHĨA với:', options: ['help', 'refuse', 'delay', 'ignore'], answer: 'help', explanation: 'assist = help (hỗ trợ, giúp đỡ).' },
  { id: 'sc-2-2', tier: 2, mode: 'antonym', promptWord: 'increase', promptVi: 'tăng lên', questionLabel: 'Chọn từ TRÁI NGHĨA với:', options: ['decrease', 'improve', 'expand', 'collect'], answer: 'decrease', explanation: 'increase (tăng) ↔ decrease (giảm).' },
  { id: 'sc-2-3', tier: 2, mode: 'synonym', promptWord: 'purchase', promptVi: 'mua sắm', questionLabel: 'Chọn từ ĐỒNG NGHĨA với:', options: ['buy', 'borrow', 'repair', 'deliver'], answer: 'buy', explanation: 'purchase = buy (mua — dùng nhiều trong TOEIC).' },
  { id: 'sc-2-4', tier: 2, mode: 'antonym', promptWord: 'ancient', promptVi: 'cổ xưa', questionLabel: 'Chọn từ TRÁI NGHĨA với:', options: ['modern', 'famous', 'quiet', 'wooden'], answer: 'modern', explanation: 'ancient (cổ đại) ↔ modern (hiện đại).' },
  { id: 'sc-2-5', tier: 2, mode: 'synonym', promptWord: 'reliable', promptVi: 'đáng tin cậy', questionLabel: 'Chọn từ ĐỒNG NGHĨA với:', options: ['trustworthy', 'careless', 'nervous', 'fragile'], answer: 'trustworthy', explanation: 'reliable = trustworthy (đáng tin cậy).' },
  { id: 'sc-2-6', tier: 2, mode: 'false_friend', promptWord: 'actually', promptVi: 'thực ra', questionLabel: 'Bẫy False Friend — "actually" nghĩa chuẩn là:', options: ['trên thực tế, thật ra', 'hiện tại, lúc này', 'nhanh chóng', 'chính xác'], answer: 'trên thực tế, thật ra', explanation: 'Bẫy kinh điển: "actually" = thực ra (in fact), KHÔNG phải "hiện tại" (currently).' },
  // Tier 3
  { id: 'sc-3-1', tier: 3, mode: 'synonym', promptWord: 'mandatory', promptVi: 'bắt buộc', questionLabel: 'Chọn từ ĐỒNG NGHĨA với:', options: ['compulsory', 'optional', 'temporary', 'flexible'], answer: 'compulsory', explanation: 'mandatory = compulsory = obligatory (bắt buộc).' },
  { id: 'sc-3-2', tier: 3, mode: 'antonym', promptWord: 'scarce', promptVi: 'khan hiếm', questionLabel: 'Chọn từ TRÁI NGHĨA với:', options: ['abundant', 'limited', 'fragile', 'obscure'], answer: 'abundant', explanation: 'scarce (khan hiếm) ↔ abundant (dồi dào).' },
  { id: 'sc-3-3', tier: 3, mode: 'synonym', promptWord: 'postpone', promptVi: 'trì hoãn', questionLabel: 'Chọn từ ĐỒNG NGHĨA với:', options: ['defer', 'accelerate', 'resume', 'cancel'], answer: 'defer', explanation: 'postpone = put off = defer (hoãn lại; khác với cancel = hủy bỏ).' },
  { id: 'sc-3-4', tier: 3, mode: 'false_friend', promptWord: 'eventually', promptVi: 'cuối cùng thì', questionLabel: 'Bẫy nghĩa hay nhầm — "eventually" có nghĩa là:', options: ['cuối cùng thì, rốt cuộc', 'có thể xảy ra', 'ngẫu nhiên, tình cờ', 'tạm thời'], answer: 'cuối cùng thì, rốt cuộc', explanation: '"eventually" = in the end (cuối cùng), KHÔNG phải "có thể" (possibly).' },
  { id: 'sc-3-5', tier: 3, mode: 'synonym', promptWord: 'feasible', promptVi: 'khả thi', questionLabel: 'Chọn từ ĐỒNG NGHĨA với:', options: ['viable', 'futile', 'rigid', 'hostile'], answer: 'viable', explanation: 'feasible = viable = workable (khả thi, làm được).' },
  { id: 'sc-3-6', tier: 3, mode: 'antonym', promptWord: 'transparent', promptVi: 'minh bạch', questionLabel: 'Chọn từ TRÁI NGHĨA với:', options: ['opaque', 'visible', 'candid', 'obvious'], answer: 'opaque', explanation: 'transparent (minh bạch/trong suốt) ↔ opaque (mờ đục, thiếu minh bạch).' },
  // Tier 4
  { id: 'sc-4-1', tier: 4, mode: 'synonym', promptWord: 'mitigate', promptVi: 'giảm nhẹ', questionLabel: 'Chọn từ ĐỒNG NGHĨA học thuật với:', options: ['alleviate', 'aggravate', 'provoke', 'fabricate'], answer: 'alleviate', explanation: 'mitigate = alleviate (làm giảm nhẹ rủi ro/tác hại), trái với aggravate (làm trầm trọng thêm).' },
  { id: 'sc-4-2', tier: 4, mode: 'antonym', promptWord: 'lucrative', promptVi: 'sinh lời cao', questionLabel: 'Chọn từ TRÁI NGHĨA với:', options: ['unprofitable', 'prosperous', 'solvent', 'affluent'], answer: 'unprofitable', explanation: 'lucrative (béo bở, sinh lời) ↔ unprofitable (không sinh lời).' },
  { id: 'sc-4-3', tier: 4, mode: 'false_friend', promptWord: 'comprehensive', promptVi: 'toàn diện', questionLabel: 'Phân biệt bẫy ETS — "comprehensive" khác gì "comprehensible"?', options: ['toàn diện, bao quát', 'dễ hiểu', 'cạnh tranh', 'bị nén lại'], answer: 'toàn diện, bao quát', explanation: 'comprehensive = toàn diện (thorough); comprehensible = có thể hiểu được.' },
  { id: 'sc-4-4', tier: 4, mode: 'synonym', promptWord: 'expedite', promptVi: 'đẩy nhanh', questionLabel: 'Chọn từ ĐỒNG NGHĨA với:', options: ['accelerate', 'impede', 'prolong', 'suspend'], answer: 'accelerate', explanation: 'expedite = accelerate / speed up (xúc tiến, đẩy nhanh tiến độ).' },
  { id: 'sc-4-5', tier: 4, mode: 'false_friend', promptWord: 'disinterested', promptVi: 'vô tư, công tâm', questionLabel: 'Bẫy từ vựng C1 — "disinterested" chuẩn xác nghĩa là:', options: ['khách quan, không tư lợi', 'chán nản, không hứng thú', 'lười biếng', 'thiếu kiên nhẫn'], answer: 'khách quan, không tư lợi', explanation: 'disinterested = impartial (công tâm, không vụ lợi); không hứng thú là "uninterested".' },
  { id: 'sc-4-6', tier: 4, mode: 'antonym', promptWord: 'obsolete', promptVi: 'lỗi thời', questionLabel: 'Chọn từ TRÁI NGHĨA với:', options: ['cutting-edge', 'archaic', 'redundant', 'defunct'], answer: 'cutting-edge', explanation: 'obsolete (lỗi thời) ↔ cutting-edge (tối tân, tiên tiến nhất).' },
  // Tier 5
  { id: 'sc-5-1', tier: 5, mode: 'synonym', promptWord: 'ubiquitous', promptVi: 'phổ biến khắp nơi', questionLabel: 'Chọn từ ĐỒNG NGHĨA C2 với:', options: ['omnipresent', 'ephemeral', 'clandestine', 'elusive'], answer: 'omnipresent', explanation: 'ubiquitous = omnipresent (hiện diện khắp mọi nơi).' },
  { id: 'sc-5-2', tier: 5, mode: 'antonym', promptWord: 'ephemeral', promptVi: 'phù du, ngắn ngủi', questionLabel: 'Chọn từ TRÁI NGHĨA C2 với:', options: ['perpetual', 'fleeting', 'transient', 'momentary'], answer: 'perpetual', explanation: 'ephemeral = fleeting/transient (chóng tàn) ↔ perpetual (vĩnh cửu, lâu dài).' },
  { id: 'sc-5-3', tier: 5, mode: 'synonym', promptWord: 'scrupulous', promptVi: 'tỉ mỉ, chính trực', questionLabel: 'Chọn từ ĐỒNG NGHĨA C2 với:', options: ['meticulous', 'negligent', 'arbitrary', 'capricious'], answer: 'meticulous', explanation: 'scrupulous = meticulous (cẩn trọng tỉ mỉ từng chi tiết).' },
  { id: 'sc-5-4', tier: 5, mode: 'false_friend', promptWord: 'enervate', promptVi: 'làm suy yếu', questionLabel: 'Bẫy C2 kinh điển — "enervate" có nghĩa là:', options: ['làm suy kiệt sức lực', 'tiếp thêm năng lượng', 'kích động đám đông', 'cải tổ hệ thống'], answer: 'làm suy kiệt sức lực', explanation: 'Nhiều thí sinh đoán nhầm từ "energy", nhưng "enervate" = weaken (làm suy yếu, rút cạn sinh lực)!' },
  { id: 'sc-5-5', tier: 5, mode: 'antonym', promptWord: 'tenacious', promptVi: 'kiên định', questionLabel: 'Chọn từ TRÁI NGHĨA C2 với:', options: ['irresolute', 'steadfast', 'resilient', 'dogged'], answer: 'irresolute', explanation: 'tenacious (bền bỉ kiên quyết) ↔ irresolute (do dự, thiếu quyết đoán).' },
  { id: 'sc-5-6', tier: 5, mode: 'synonym', promptWord: 'discrepancy', promptVi: 'sự sai lệch', questionLabel: 'Chọn từ ĐỒNG NGHĨA C2 với:', options: ['divergence', 'consensus', 'conformity', 'symmetry'], answer: 'divergence', explanation: 'discrepancy = divergence / inconsistency (sự sai lệch, bất nhất).' },
];

export interface TieredGrammarPuzzle {
  id: string;
  tier: DifficultyTier;
  prompt: string;
  options: string[];
  answer: string;
  explanation: string;
}

export const TIERED_GRAMMAR_BANK: TieredGrammarPuzzle[] = [
  // Tier 1 (A1-A2)
  { id: 'tg-1-1', tier: 1, prompt: 'She ___ to the office by subway every morning.', options: ['goes', 'go', 'going', 'is go'], answer: 'goes', explanation: 'Hiện tại đơn với chủ ngữ số ít "She" + thói quen "every morning" → goes.' },
  { id: 'tg-1-2', tier: 1, prompt: 'There ___ many useful books in our school library.', options: ['are', 'is', 'was', 'be'], answer: 'are', explanation: 'Danh từ số nhiều "many useful books" đi với động từ số nhiều "are".' },
  { id: 'tg-1-3', tier: 1, prompt: 'We have lived in Da Nang ___ 2019.', options: ['since', 'for', 'during', 'from'], answer: 'since', explanation: 'Hiện tại hoàn thành + mốc thời gian (2019) → dùng "since".' },
  { id: 'tg-1-4', tier: 1, prompt: 'This laptop is ___ than the old one.', options: ['lighter', 'more light', 'lightest', 'light'], answer: 'lighter', explanation: 'So sánh hơn với tính từ ngắn "light" → lighter + than.' },
  // Tier 2 (B1)
  { id: 'tg-2-1', tier: 2, prompt: 'If it ___ tomorrow, the outdoor workshop will be postponed.', options: ['rains', 'will rain', 'rained', 'is raining'], answer: 'rains', explanation: 'Câu điều kiện loại 1: Mệnh đề If chia Hiện tại đơn (rains), mệnh đề chính dùng will.' },
  { id: 'tg-2-2', tier: 2, prompt: 'The manager asked us ___ the report before 5 PM.', options: ['to submit', 'submit', 'submitting', 'submitted'], answer: 'to submit', explanation: 'Cấu trúc "ask + O + to V": yêu cầu ai làm gì.' },
  { id: 'tg-2-3', tier: 2, prompt: 'By the time the train arrived, most passengers ___ the platform.', options: ['had left', 'have left', 'leave', 'were leaving'], answer: 'had left', explanation: 'Hành động rời sân ga xảy ra trước lúc tàu đến trong quá khứ → Quá khứ hoàn thành (had left).' },
  { id: 'tg-2-4', tier: 2, prompt: 'The new software is easy to use, ___ makes training faster.', options: ['which', 'that', 'what', 'who'], answer: 'which', explanation: 'Mệnh đề quan hệ không xác định (sau dấu phẩy) thay cho cả mệnh đề trước → chỉ dùng "which", không dùng "that".' },
  // Tier 3 (B2)
  { id: 'tg-3-1', tier: 3, prompt: 'The conference was rescheduled ___ severe weather conditions.', options: ['due to', 'because', 'although', 'despite of'], answer: 'due to', explanation: 'Sau chỗ trống là cụm danh từ → dùng giới từ "due to" (không dùng "because" hay "despite of").' },
  { id: 'tg-3-2', tier: 3, prompt: 'The total expenditure on raw materials ___ dramatically over two quarters.', options: ['has risen', 'have risen', 'are rising', 'were risen'], answer: 'has risen', explanation: 'Chủ ngữ chính là danh từ số ít "The total expenditure" → động từ số ít "has risen".' },
  { id: 'tg-3-3', tier: 3, prompt: 'Our division is committed to ___ customer response times.', options: ['reducing', 'reduce', 'reduction', 'reduced'], answer: 'reducing', explanation: 'Cụm "be committed to + V-ing" (to là giới từ).' },
  { id: 'tg-3-4', tier: 3, prompt: 'Neither the initial budget ___ the revised forecast satisfied investors.', options: ['nor', 'or', 'and', 'but'], answer: 'nor', explanation: 'Liên từ tương quan cố định: Neither ... nor ...' },
  // Tier 4 (C1 / TOEIC 850+)
  { id: 'tg-4-1', tier: 4, prompt: 'The executive board requested that every director ___ an independent audit.', options: ['submit', 'submits', 'submitted', 'would submit'], answer: 'submit', explanation: 'Thể giả định (Subjunctive): request that + S + V(bare infinitive).' },
  { id: 'tg-4-2', tier: 4, prompt: '___ completed the preliminary audit, the consultant briefed the CEO.', options: ['Having', 'Have', 'Had', 'To have'], answer: 'Having', explanation: 'Phân từ hoàn thành (Having + V3/ed) diễn tả hành động hoàn tất trước mệnh đề chính.' },
  { id: 'tg-4-3', tier: 4, prompt: 'Should you ___ further clarification, please contact legal counsel.', options: ['require', 'requires', 'required', 'requiring'], answer: 'require', explanation: 'Đảo ngữ câu điều kiện loại 1: Should + S + V(bare).' },
  { id: 'tg-4-4', tier: 4, prompt: 'All vendors must operate in strict compliance ___ municipal guidelines.', options: ['with', 'to', 'for', 'upon'], answer: 'with', explanation: 'Collocation chuẩn ETS: in compliance with (tuân thủ theo).' },
  // Tier 5 (C2 / Grandmaster)
  { id: 'tg-5-1', tier: 5, prompt: 'Hardly ___ the keynote address when market analysts raised objections.', options: ['had the CFO concluded', 'the CFO concluded', 'did the CFO concluded', 'has the CFO concluded'], answer: 'had the CFO concluded', explanation: 'Đảo ngữ phủ định: Hardly + had + S + V3/ed ... when + S + V2/ed.' },
  { id: 'tg-5-2', tier: 5, prompt: 'Were the merger ___ today, regional redundancies would be unavoidable.', options: ['to proceed', 'proceed', 'proceeding', 'proceeded'], answer: 'to proceed', explanation: 'Đảo ngữ điều kiện loại 2 giả định tương lai ít khả năng: Were + S + to V.' },
  { id: 'tg-5-3', tier: 5, prompt: 'Not until the external audit concluded ___ the true scale of the deficit.', options: ['did management grasp', 'management grasped', 'had management grasp', 'grasped management'], answer: 'did management grasp', explanation: 'Đảo ngữ "Not until + mệnh đề thời gian + trợ động từ + S + V(bare)" ở mệnh đề chính.' },
  { id: 'tg-5-4', tier: 5, prompt: 'Little ___ that the seemingly minor clause would invalidate the contract.', options: ['did they realize', 'they realized', 'had they realize', 'were they realize'], answer: 'did they realize', explanation: 'Đảo ngữ với trạng từ phủ định "Little" đầu câu → Little + did + S + V(bare).' },
];

export interface TieredDetectivePuzzle {
  id: string;
  tier: DifficultyTier;
  sentence: string;
  wrongIndex: number;
  replacement: string;
  explanation: string;
}

export const TIERED_DETECTIVE_BANK: TieredDetectivePuzzle[] = [
  { id: 'td-1-1', tier: 1, sentence: 'She go to the training center every Tuesday afternoon', wrongIndex: 1, replacement: 'goes', explanation: 'Chủ ngữ ngôi 3 số ít "She" ở thì Hiện tại đơn phải chia "goes".' },
  { id: 'td-1-2', tier: 1, sentence: 'There is three new laptops waiting in the conference room', wrongIndex: 1, replacement: 'are', explanation: '"three new laptops" là số nhiều → dùng "There are".' },
  { id: 'td-2-1', tier: 2, sentence: 'The team discussed about the quarterly marketing strategy yesterday', wrongIndex: 3, replacement: '(bỏ about)', explanation: 'Động từ "discuss" là ngoại động từ, đi thẳng với tân ngữ (không dùng "discuss about").' },
  { id: 'td-2-2', tier: 2, sentence: 'Despite of the heavy rain the outdoor event continued smoothly', wrongIndex: 1, replacement: '(bỏ of)', explanation: 'Dùng "Despite + N" hoặc "In spite of + N", tuyệt đối không có "Despite of".' },
  { id: 'td-3-1', tier: 3, sentence: 'The total cost of repairing imported machines have exceeded forecasts', wrongIndex: 7, replacement: 'has', explanation: 'Chủ ngữ chính là "The total cost" (số ít) → động từ phải là "has".' },
  { id: 'td-3-2', tier: 3, sentence: 'The HR department provided valuable career advices to new graduates', wrongIndex: 6, replacement: 'advice', explanation: '"advice" là danh từ không đếm được, không bao giờ thêm "s".' },
  { id: 'td-4-1', tier: 4, sentence: 'The managing director requested that every department head submits audits early', wrongIndex: 8, replacement: 'submit', explanation: 'Thể giả định sau "requested that": động từ luôn nguyên mẫu không s/es → "submit".' },
  { id: 'td-4-2', tier: 4, sentence: 'All corporate transactions must be conducted in compliance to local regulations', wrongIndex: 8, replacement: 'with', explanation: 'Cụm giới từ chuẩn ETS là "in compliance with", không dùng "to".' },
  { id: 'td-5-1', tier: 5, sentence: 'Hardly the senior auditor had arrived when the emergency meeting commenced', wrongIndex: 1, replacement: 'had the senior auditor', explanation: 'Đảo ngữ phủ định với Hardly ở đầu câu: trợ động từ "had" phải đứng trước chủ ngữ.' },
  { id: 'td-5-2', tier: 5, sentence: 'The executive committee is firmly committed to promote sustainable corporate governance', wrongIndex: 7, replacement: 'promoting', explanation: 'Cấu trúc "be committed to + V-ing" (to là giới từ).' },
];

export interface TieredSentencePuzzle {
  id: string;
  tier: DifficultyTier;
  answer: string;
  prompt: string;
  decoy?: string;
  explanation: string;
}

export const TIERED_SENTENCE_BANK: TieredSentencePuzzle[] = [
  { id: 'ts-1-1', tier: 1, answer: 'We always review new words before going to sleep', prompt: 'Chúng tôi luôn ôn từ mới trước khi đi ngủ.', explanation: 'Trạng từ tần suất "always" đứng trước động từ thường "review".' },
  { id: 'ts-1-2', tier: 1, answer: 'She is reading an interesting book in the library', prompt: 'Cô ấy đang đọc một cuốn sách thú vị trong thư viện.', explanation: 'Thì hiện tại tiếp diễn: S + is + V-ing + O + trạng ngữ chỉ nơi chốn.' },
  { id: 'ts-2-1', tier: 2, answer: 'Although the schedule was tight we delivered on time', prompt: 'Mặc dù lịch trình gấp gáp chúng tôi vẫn giao đúng hạn.', explanation: 'Mệnh đề nhượng bộ Although + S + V, S + V.' },
  { id: 'ts-2-2', tier: 2, answer: 'The manager asked every member to check the draft', prompt: 'Quản lý yêu cầu mọi thành viên kiểm tra bản nháp.', explanation: 'Cấu trúc ask + O + to V.' },
  { id: 'ts-3-1', tier: 3, answer: 'All employees are required to adhere to safety regulations', prompt: 'Mọi nhân viên được yêu cầu tuân thủ quy định an toàn.', explanation: 'Bị động: S + are required to + adhere to + N.' },
  { id: 'ts-3-2', tier: 3, answer: 'The preliminary survey revealed a sharp increase in satisfaction', prompt: 'Khảo sát sơ bộ cho thấy mức tăng mạnh về sự hài lòng.', explanation: 'Collocation: reveal a sharp increase in.' },
  { id: 'ts-4-1', tier: 4, answer: 'Having completed the rigorous training all candidates received certification', prompt: 'Sau khi hoàn thành đào tạo khắt khe tất cả ứng viên đều nhận chứng chỉ.', explanation: 'Rút gọn phân từ hoàn thành: Having + V3/ed, S + V2/ed.' },
  { id: 'ts-4-2', tier: 4, answer: 'Should you require further assistance please contact customer support', prompt: 'Nếu quý khách cần hỗ trợ thêm vui lòng liên hệ chăm sóc khách hàng.', explanation: 'Đảo ngữ câu điều kiện loại 1: Should + S + V(bare).' },
  { id: 'ts-5-1', tier: 5, answer: 'Hardly had the briefing started when the server crashed', prompt: 'Cuộc họp vừa mới bắt đầu thì máy chủ đã gặp sự cố.', decoy: 'did', explanation: 'Đảo ngữ Hardly + had + S + V3/ed + when + Clause (cẩn thận mảnh ghép nhiễu "did").' },
  { id: 'ts-5-2', tier: 5, answer: 'Only by conducting regular audits can firms ensure transparency', prompt: 'Chỉ bằng cách kiểm toán định kỳ doanh nghiệp mới đảm bảo minh bạch.', decoy: 'firms can', explanation: 'Đảo ngữ Only by + V-ing: trợ động từ "can" phải đảo lên trước "firms".' },
];
