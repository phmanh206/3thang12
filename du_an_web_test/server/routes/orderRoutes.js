// /server/routes/orderRoutes.js
const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');

// Lấy danh sách đơn hàng
router.get('/', orderController.listOrders);

// Tạo đơn hàng mới
router.post('/', orderController.createOrder);

// ⚠️ ROUTES CỤ THỂ PHẢI ĐẶT TRƯỚC ROUTES CHUNG (/:orderId)
// Cập nhật trạng thái đơn hàng (/:orderId/status)
router.patch('/:orderId/status', orderController.updateOrderStatus);

// Xóa đơn hàng (DELETE /:orderId)
router.delete('/:orderId', orderController.deleteOrder);

// ROUTES CHUNG (/:orderId) - ĐẶT SAU
// Lấy chi tiết đơn hàng (GET /:orderId)
router.get('/:orderId', orderController.getOrderById);

// Cập nhật đơn hàng (PATCH /:orderId)
router.patch('/:orderId', orderController.updateOrder);

module.exports = router;
