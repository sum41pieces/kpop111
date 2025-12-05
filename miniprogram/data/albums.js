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
  return candidates;
}

function findMatchImage(album, files = []) {
  const candidates = getNameCandidates(album);
  if (!candidates.length || !files.length) return '';
  const lowerFiles = files.map((p) => ({
    path: p,
    name: normalizeName(stripExt(p.split('/').pop() || '')),
  }));
  for (const candidate of candidates) {
    const norm = normalizeName(candidate);
    const hit = lowerFiles.find((f) => norm && f.name.includes(norm));
    if (hit) return hit.path;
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

