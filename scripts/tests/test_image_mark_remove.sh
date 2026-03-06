#!/bin/bash
# test_image_mark_remove.sh
# 测试图片 mark/remove 功能，校验 refCount

echo "=== 测试图片 mark/remove 功能 ==="
echo ""

# 设置测试参数（需要根据实际情况修改）
FILE_ID="test_file_id_123"
PRODUCT_ID="test_product_456"
TYPE="products"

echo "1. 测试 markUsed..."
echo "   调用: image_markUsed(fileId=$FILE_ID, type=$TYPE, id=$PRODUCT_ID)"
echo "   预期: refCount 增加 1"
echo ""

echo "2. 测试 removeUsed..."
echo "   调用: image_removeUsed(fileId=$FILE_ID, type=$TYPE, id=$PRODUCT_ID)"
echo "   预期: refCount 减少 1"
echo ""

echo "3. 校验 media_library 记录..."
echo "   查询: media_library.where({ fileID: $FILE_ID })"
echo "   预期: refCount 与 usedBy.$TYPE 数组长度一致"
echo ""

echo "注意：此脚本需要在实际环境中运行，并调用云函数进行测试。"
echo "建议使用微信开发者工具或云函数测试工具执行。"



