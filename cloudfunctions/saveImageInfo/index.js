const cloud = require('wx-server-sdk');

cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

const db = cloud.database();

/**
 * saveImageInfo
 * 保存图片信息到数据库
 * 入参：{ fileID, fileName, uploadTime, uploaderOpenid }
 */
exports.main = async (event) => {
  try {
    const { fileID, fileName, uploadTime, uploaderOpenid } = event || {};

    // 参数校验
    if (!fileID) {
      return {
        success: false,
        message: 'fileID 不能为空',
        code: 'INVALID_PARAM',
      };
    }

    if (!fileName) {
      return {
        success: false,
        message: 'fileName 不能为空',
        code: 'INVALID_PARAM',
      };
    }

    if (!uploaderOpenid) {
      return {
        success: false,
        message: 'uploaderOpenid 不能为空',
        code: 'INVALID_PARAM',
      };
    }

    // 写入数据库集合 images
    const result = await db.collection('images').add({
      data: {
        fileID: fileID,
        fileName: fileName,
        uploadTime: uploadTime || new Date().getTime(),
        uploaderOpenid: uploaderOpenid,
        createTime: db.serverDate(), // 服务器时间
      },
    });

    return {
      success: true,
      data: {
        _id: result._id,
        fileID: fileID,
        fileName: fileName,
      },
      message: '图片信息保存成功',
    };
  } catch (error) {
    console.error('saveImageInfo error', error);
    return {
      success: false,
      message: error.message || '保存图片信息失败',
      code: 'SAVE_IMAGE_INFO_ERROR',
    };
  }
};

