const DEFAULT_IMAGE = '/images/default-goods-image.png';

function parseImage(imageObj) {
  if (!imageObj) return DEFAULT_IMAGE;
  if (typeof imageObj === 'string') return imageObj || DEFAULT_IMAGE;
  if (Array.isArray(imageObj) && imageObj.length > 0) {
    return parseImage(imageObj[0]);
  }
  if (imageObj.fileID || imageObj.fileId) return imageObj.fileID || imageObj.fileId;
  if (imageObj.url) return imageObj.url;
  if (imageObj.img) return imageObj.img;
  return DEFAULT_IMAGE;
}

module.exports = {
  parseImage,
  DEFAULT_IMAGE,
};



