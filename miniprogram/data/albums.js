// Helper utilities to unify album image usage with local files under /images/products/
const DEFAULT_COVER = '/images/default-goods-image.png';
const PLACEHOLDER_PREFIXES = ['https://via.placeholder.com', 'http://via.placeholder.com'];
const LOCAL_ALBUM_DIRS = [
  { dir: '/images/products', prefix: '/images/products' },
  { dir: '/images/albums', prefix: '/images/albums' },
  { dir: '/images/banners', prefix: '/images/banners' },
  { dir: `${wx.env.USER_DATA_PATH}/images/products`, prefix: '/images/products' },
  { dir: `${wx.env.USER_DATA_PATH}/images/albums`, prefix: '/images/albums' },
  { dir: `${wx.env.USER_DATA_PATH}/images/banners`, prefix: '/images/banners' },
];
const IMAGE_EXTS = ['.jpg', '.jpeg', '.png', '.webp'];

const fs = wx.getFileSystemManager ? wx.getFileSystemManager() : null;
let cachedAlbumPaths = null;

function isPlaceholderOrExternal(image) {
  if (!image) return true;
  const isPlaceholder = PLACEHOLDER_PREFIXES.some((p) => image.startsWith(p));
  const isExternal = image.startsWith('http://') || image.startsWith('https://');
  return isPlaceholder || isExternal;
}

function stripExt(name = '') {
  return name.replace(/\.[^.]+$/, '');
}

function normalizeName(name = '') {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '');
}

function toSafeId(name = '') {
  return stripExt(name).toLowerCase().replace(/\s+/g, '-');
}

// Comprehensive keyword extraction with multiple strategies
function extractKeyWords(name = '', artist = '') {
  const lower = (name + ' ' + artist).toLowerCase();
  const words = [];
  const wordSet = new Set();
  
  // 1. Artist names (with variations)
  const artistMap = {
    'bts': ['bts', 'army'],
    'blackpink': ['blackpink', 'bp'],
    'seventeen': ['seventeen', 'svt', 'carat'],
    'newjeans': ['newjeans', 'bunnies'],
    'ateez': ['ateez', 'atez'],
    'stray kids': ['straykids', 'stray', 'kids', 'skz'],
    'twice': ['twice', 'once'],
    'nct dream': ['nctdream', 'nct', 'dream'],
    'aespa': ['aespa', 'my'],
  };
  
  const artistLower = artist.toLowerCase();
  for (const [key, variants] of Object.entries(artistMap)) {
    if (artistLower.includes(key) || lower.includes(key)) {
      variants.forEach(v => {
        if (lower.includes(v)) {
          wordSet.add(v);
        }
      });
    }
  }
  
  // 2. Extract year numbers (e.g., 2021, 2024)
  const yearMatches = lower.match(/\b(20\d{2})\b/g);
  if (yearMatches) {
    yearMatches.forEach(y => wordSet.add(y));
  }
  
  // 3. Extract version numbers (e.g., v4, ver.4, ver4, ver.2)
  const verMatches = lower.match(/\b(ver\.?\s*[0-9]+|v[0-9]+)\b/g);
  if (verMatches) {
    verMatches.forEach(v => {
      const cleaned = v.replace(/\s+/g, '').replace(/\./g, '').toLowerCase();
      wordSet.add(cleaned);
      // Also add just the number
      const numMatch = cleaned.match(/(\d+)/);
      if (numMatch) wordSet.add(numMatch[1]);
    });
  }
  
  // 4. Extract special symbols and terms
  if (lower.includes('∞') || lower.includes('infinity')) wordSet.add('infinity');
  if (lower.includes('∞')) wordSet.add('candybong');
  
  // 5. Extract product type keywords (high weight)
  const productTypes = [
    'photobook', 'lightstick', 'bomb', 'bong', 'vinyl', 'tote', 'bag',
    'hoodie', 'keychain', 'plush', 'badge', 'strap', 'collector', 'holo',
    'limited', 'edition', 'box', 'set', 'orange', 'halloween', 'seasons',
    'greetings', 'memories', 'proof', 'world', 'istj', 'face', 'sun',
    'young', 'forever', 'born', 'pink', 'omg', 'weverse', 'tinytan',
    'caratland', 'nachimbong', 'hammer', 'candybong', 'army', 'carat',
    'logo', 'official', 'phone', 'ep', 'fin', 'will'
  ];
  
  productTypes.forEach(type => {
    if (lower.includes(type)) {
      wordSet.add(type);
    }
  });
  
  // 6. Extract all meaningful words (length >= 3, excluding common words)
  const commonWords = new Set([
    'the', 'of', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for',
    'with', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has',
    'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should', 'may',
    'might', 'must', 'can', 'this', 'that', 'these', 'those', 'i', 'you', 'he',
    'she', 'it', 'we', 'they', 'my', 'your', 'his', 'her', 'its', 'our', 'their'
  ]);
  
  // Split by non-alphanumeric and extract words
  const allWords = lower.split(/[^a-z0-9]+/).filter(w => {
    return w.length >= 3 && !commonWords.has(w);
  });
  
  allWords.forEach(w => wordSet.add(w));
  
  return Array.from(wordSet);
}

// Calculate match score between product and filename
function calculateMatchScore(productWords, fileName, fileNormalized) {
  let score = 0;
  let matchedWords = 0;
  const totalWords = productWords.length;
  
  if (totalWords === 0) return 0;
  
  for (const word of productWords) {
    const normWord = normalizeName(word);
    const lowerWord = word.toLowerCase();
    
    // Exact word match (highest score)
    if (fileNormalized.includes(normWord) || fileName.includes(lowerWord)) {
      score += 10;
      matchedWords++;
    }
    // Partial match (word contains or is contained)
    else if (normWord.length >= 4) {
      if (fileNormalized.includes(normWord) || normWord.includes(fileNormalized.substring(0, normWord.length))) {
        score += 5;
        matchedWords++;
      }
    }
  }
  
  // Bonus for high match ratio
  const matchRatio = matchedWords / totalWords;
  if (matchRatio >= 0.6) {
    score += Math.floor(matchRatio * 20);
  }
  
  return { score, matchedWords, matchRatio };
}

function getNameCandidates(album = {}) {
  const candidates = [
    album.title,
    album.name,
    album.album_name,
    album.albumId,
    album.album_id,
    album.id,
  ]
    .filter(Boolean)
    .map((v) => String(v).toLowerCase());
  
  // Add artist + title combinations with various separators
  if (album.artist && album.title) {
    const artistLower = album.artist.toLowerCase();
    const titleLower = album.title.toLowerCase();
    candidates.push(`${artistLower}-${titleLower}`);
    candidates.push(`${artistLower}${titleLower}`);
    candidates.push(`${titleLower}-${artistLower}`);
    candidates.push(`${titleLower}${artistLower}`);
  }
  
  return candidates;
}

function findMatchImage(album, files = []) {
  const candidates = getNameCandidates(album);
  if (!candidates.length || !files.length) return '';
  
  const title = album.title || album.name || '';
  const artist = album.artist || '';
  
  // Prepare file data
  const lowerFiles = files.map((p) => {
    const fileName = stripExt(p.split('/').pop() || '');
    return {
      path: p,
      name: normalizeName(fileName),
      original: fileName.toLowerCase(),
      fileName: fileName,
    };
  });
  
  // Strategy 1: Exact normalized match (highest priority)
  for (const candidate of candidates) {
    const norm = normalizeName(candidate);
    if (!norm) continue;
    
    const exactHit = lowerFiles.find((f) => f.name === norm);
    if (exactHit) return exactHit.path;
  }
  
  // Strategy 2: Bidirectional contains match
  for (const candidate of candidates) {
    const norm = normalizeName(candidate);
    if (!norm || norm.length < 4) continue;
    
    const containsHit = lowerFiles.find((f) => {
      if (!f.name || !norm) return false;
      // Check both directions
      if (f.name.includes(norm) || norm.includes(f.name)) {
        // Prefer longer matches
        const matchLength = Math.min(f.name.length, norm.length);
        return matchLength >= Math.max(4, Math.min(f.name.length, norm.length) * 0.5);
      }
      return false;
    });
    if (containsHit) return containsHit.path;
  }
  
  // Strategy 3: Comprehensive keyword matching with scoring
  const productKeyWords = extractKeyWords(title, artist);
  
  if (productKeyWords.length > 0) {
    const scoredFiles = lowerFiles.map(f => {
      const matchResult = calculateMatchScore(productKeyWords, f.original, f.name);
      return {
        file: f,
        score: matchResult.score,
        matchedWords: matchResult.matchedWords,
        matchRatio: matchResult.matchRatio,
      };
    }).filter(item => item.score > 0);
    
    if (scoredFiles.length > 0) {
      // Sort by score (descending), then by match ratio
      scoredFiles.sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return b.matchRatio - a.matchRatio;
      });
      
      // Require at least 30% keyword match or score >= 15
      const bestMatch = scoredFiles[0];
      if (bestMatch.matchRatio >= 0.3 || bestMatch.score >= 15) {
        return bestMatch.file.path;
      }
    }
  }
  
  // Strategy 4: Longest common substring matching (for complex cases)
  for (const candidate of candidates) {
    const norm = normalizeName(candidate);
    if (!norm || norm.length < 6) continue;
    
    // Try matching significant chunks (at least 8 characters for better accuracy)
    for (let chunkSize = Math.min(norm.length, 12); chunkSize >= 8; chunkSize--) {
      for (let i = 0; i <= norm.length - chunkSize; i++) {
        const chunk = norm.substring(i, i + chunkSize);
        const chunkHit = lowerFiles.find((f) => f.name.includes(chunk));
        if (chunkHit) return chunkHit.path;
      }
    }
  }
  
  return '';
}

async function readLocalAlbumImages() {
  if (cachedAlbumPaths) return cachedAlbumPaths;
  if (!fs) return [];
  const results = [];
  for (const { dir, prefix } of LOCAL_ALBUM_DIRS) {
    try {
      const res = await new Promise((resolve, reject) => {
        fs.readdir({
          dirPath: dir,
          success: resolve,
          fail: reject,
        });
      });
      const files = (res.files || []).filter((name) =>
        IMAGE_EXTS.some((ext) => name.toLowerCase().endsWith(ext)),
      );
      files.forEach((name) => results.push(`${prefix}/${name}`));
    } catch (e) {
      // continue to next dir
    }
  }
  cachedAlbumPaths = results;
  return results;
}

function attachCoverWithFiles(album = {}, files = []) {
  const matched = findMatchImage(album, files);
  const cover = matched || (!isPlaceholderOrExternal(album.cover_url) && album.cover_url) || DEFAULT_COVER;
  return {
    ...album,
    cover_url: cover,
    image: album.image || cover,
  };
}

async function attachLocalCover(album = {}) {
  const files = await readLocalAlbumImages();
  const mapped = attachCoverWithFiles(album, files);
  if (!findMatchImage(album, files) && isPlaceholderOrExternal(album.cover_url)) {
    console.warn(`No local image matched for album: ${album.title || album.name || album.album_id || ''}`);
  }
  return mapped;
}

async function attachLocalCovers(list = []) {
  const files = await readLocalAlbumImages();
  const mapped = (list || []).map((item) => {
    const matched = findMatchImage(item, files);
    if (!matched && isPlaceholderOrExternal(item.cover_url)) {
      console.warn(`No local image matched for album: ${item.title || item.name || item.album_id || ''}`);
    }
    return attachCoverWithFiles(item, files);
  });
  return mapped;
}

async function buildAlbumDataFromFiles() {
  const files = await readLocalAlbumImages();
  return files.map((path, idx) => {
    const base = stripExt(path.split('/').pop() || '');
    return {
      id: toSafeId(base) || `album-${idx + 1}`,
      name: base,
      price: null,
      category: '',
      description: '',
      image: path,
    };
  });
}

module.exports = {
  readLocalAlbumImages,
  attachLocalCover,
  attachLocalCovers,
  buildAlbumDataFromFiles,
};

