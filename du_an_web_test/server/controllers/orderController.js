const db = require('../config/db.config');
const orderModel = require('../models/orderModel');

// ===========================
// TẠO MÃ ĐƠN TỰ ĐỘNG
// ===========================
async function generateOrderId() {
    const [rows] = await db.query(`
        SELECT order_id FROM orders ORDER BY CAST(SUBSTRING(order_id, 4) AS UNSIGNED) DESC LIMIT 1
    `);

    if (rows.length === 0) return "ORD001";

    const last = rows[0].order_id.replace("ORD", "");
    const next = String(parseInt(last) + 1).padStart(3, "0");

    return "ORD" + next;
}

const orderController = {

    // ===========================
    // LẤY DANH SÁCH ĐƠN HÀNG
    // ===========================
    listOrders: async (req, res) => {
        try {
            const orders = await orderModel.getAllOrders();
            res.status(200).json(orders || []);
        } catch (error) {
            console.error("Error listing orders:", error);
            res.status(500).json({
                message: "Lỗi SQL khi truy vấn đơn hàng.",
                details: error.message
            });
        }
    },

    // ===========================
    // TẠO ĐƠN HÀNG
    // ===========================
    createOrder: async (req, res) => {
        try {
            const {
                customerPhone,
                employeeId,
                employeeRole,
                items,
                shippingOption,
                manualShippingFee
            } = req.body;

            if (!customerPhone || !employeeId || !items || items.length === 0) {
                return res.status(400).json({ message: "Thiếu dữ liệu tạo đơn hàng." });
            }

            // 1. Tìm customer_id từ phone
            const [cust] = await db.query(
                "SELECT customer_id FROM customers WHERE phone = ?",
                [customerPhone]
            );

            if (cust.length === 0) {
                return res.status(404).json({ message: "Không tìm thấy khách hàng." });
            }

            const customerId = cust[0].customer_id;

            // 2. Tính tiền
            let subtotal = 0;
            let orderItems = [];

            for (const it of items) {
                const [prod] = await db.query(
                    "SELECT price FROM products WHERE product_id = ?",
                    [it.productId]
                );

                if (prod.length === 0)
                    return res.status(404).json({ message: `Không tìm thấy sản phẩm ${it.productId}` });

                const price = prod[0].price;
                const itemTotal = price * it.quantity;

                subtotal += itemTotal;

                orderItems.push({
                    ...it,
                    price,
                    itemTotal
                });
            }

            // 3. Tính phí ship
            let shippingFee = 0;
            if (shippingOption === "auto") {
                shippingFee = subtotal < 100000 ? 10000 : 0;
            } else {
                shippingFee = Number(manualShippingFee || 0);
            }

            const finalTotal = subtotal + shippingFee;

            // 4. Tạo order_id mới
            const orderId = await generateOrderId();

            // 5. Xác định trạng thái theo role
            let status = "Hoàn Thành";
            let orderChannel = "Trực tiếp";
            if (employeeRole === "Online Sales") {
                status = "Đang Giao";
                orderChannel = "Online";
            }

            // 6. Lưu vào bảng orders
            await db.query(
                `
                INSERT INTO orders
                (order_id, customer_id, staff_id, order_date, subtotal, shipping_cost, final_total, status, order_channel, payment_method)
                VALUES (?, ?, ?, NOW(), ?, ?, ?, ?, ?, ?)
                `,
                [orderId, customerId, employeeId, subtotal, shippingFee, finalTotal, status, orderChannel, "Tiền mặt"]
            );

            // 7. Lưu vào bảng order_details
            for (const it of orderItems) {
                await db.query(
                    `
                    INSERT INTO order_details
                    (order_id, product_id, quantity, price_at_order)
                    VALUES (?, ?, ?, ?)
                    `,
                    [orderId, it.productId, it.quantity, it.price]
                );
            }

            res.status(201).json({
                message: "Tạo đơn hàng thành công!",
                orderId,
                customerId,
                subtotal,
                shippingFee,
                finalTotal,
                status,
                items: orderItems
            });

        } catch (error) {
            console.error("Error creating order:", error);
            res.status(500).json({
                message: "Lỗi khi tạo đơn hàng.",
                details: error.message
            });
        }
    },

    // ===========================
    // LẤY CHI TIẾT ĐƠN HÀNG
    // ===========================
    getOrderById: async (req, res) => {
        try {
            const { orderId } = req.params;

            const [order] = await db.query(
                `
                SELECT 
                    o.order_id AS id,
                    c.full_name AS customerName,
                    c.phone,
                    o.final_total AS totalAmount,
                    o.subtotal,
                    o.shipping_cost,
                    o.status,
                    o.order_channel,
                    o.payment_method,
                    DATE_FORMAT(o.order_date, '%Y-%m-%d %H:%i:%s') AS orderDate,
                    e.full_name AS staffName,
                    o.staff_id
                FROM orders o
                LEFT JOIN customers c ON o.customer_id = c.customer_id
                LEFT JOIN employees e ON o.staff_id = e.user_id
                WHERE o.order_id = ?
                `,
                [orderId]
            );

            if (order.length === 0) {
                return res.status(404).json({ message: "Không tìm thấy đơn hàng." });
            }

            const [details] = await db.query(
                `
                SELECT 
                    od.product_id,
                    p.name AS product_name,
                    od.quantity,
                    od.price_at_order,
                    (od.quantity * od.price_at_order) AS totalPrice
                FROM order_details od
                LEFT JOIN products p ON od.product_id = p.product_id
                WHERE od.order_id = ?
                `,
                [orderId]
            );

            res.status(200).json({
                ...order[0],
                items: details
            });

        } catch (error) {
            console.error("Error getting order:", error);
            res.status(500).json({
                message: "Lỗi khi lấy chi tiết đơn hàng.",
                details: error.message
            });
        }
    },

    // ===========================
    // CẬP NHẬT ĐƠN HÀNG
    // ===========================
    updateOrder: async (req, res) => {
        try {
            const { orderId } = req.params;
            const { items, shippingCost } = req.body;

            if (!items || items.length === 0) {
                return res.status(400).json({ message: "Phải có ít nhất 1 sản phẩm." });
            }

            // Tính lại subtotal
            let subtotal = 0;
            for (const it of items) {
                const [prod] = await db.query(
                    "SELECT price FROM products WHERE product_id = ?",
                    [it.productId]
                );

                if (prod.length === 0) {
                    return res.status(404).json({ message: `Không tìm thấy sản phẩm ${it.productId}` });
                }

                subtotal += prod[0].price * it.quantity;
            }

            const shippingFee = Number(shippingCost || 0);
            const finalTotal = subtotal + shippingFee;

            // Cập nhật order
            await db.query(
                `
                UPDATE orders 
                SET subtotal = ?, shipping_cost = ?, final_total = ?
                WHERE order_id = ?
                `,
                [subtotal, shippingFee, finalTotal, orderId]
            );

            // Xóa order_details cũ
            await db.query("DELETE FROM order_details WHERE order_id = ?", [orderId]);

            // Thêm order_details mới
            for (const it of items) {
                const [prod] = await db.query(
                    "SELECT price FROM products WHERE product_id = ?",
                    [it.productId]
                );

                await db.query(
                    `
                    INSERT INTO order_details
                    (order_id, product_id, quantity, price_at_order)
                    VALUES (?, ?, ?, ?)
                    `,
                    [orderId, it.productId, it.quantity, prod[0].price]
                );
            }

            res.status(200).json({
                message: "Cập nhật đơn hàng thành công!",
                subtotal,
                shippingFee,
                finalTotal
            });

        } catch (error) {
            console.error("Error updating order:", error);
            res.status(500).json({
                message: "Lỗi khi cập nhật đơn hàng.",
                details: error.message
            });
        }
    },

    // ===========================
    // CẬP NHẬT TRẠNG THÁI ĐƠN HÀNG
    // ===========================
    updateOrderStatus: async (req, res) => {
        try {
            const { orderId } = req.params;
            const { status } = req.body;

            if (!status) {
                return res.status(400).json({ message: "Phải cung cấp trạng thái mới." });
            }

            const validStatuses = ["Đang Giao", "Hoàn Thành", "Hủy", "Chờ Duyệt"];
            if (!validStatuses.includes(status)) {
                return res.status(400).json({ message: "Trạng thái không hợp lệ." });
            }

            await db.query(
                "UPDATE orders SET status = ? WHERE order_id = ?",
                [status, orderId]
            );

            res.status(200).json({
                message: "Cập nhật trạng thái đơn hàng thành công!",
                status
            });

        } catch (error) {
            console.error("Error updating order status:", error);
            res.status(500).json({
                message: "Lỗi khi cập nhật trạng thái.",
                details: error.message
            });
        }
    },

    // ===========================
    // XÓA ĐƠN HÀNG
    // ===========================
    deleteOrder: async (req, res) => {
        try {
            const { orderId } = req.params;

            // Xóa order_details trước
            await db.query("DELETE FROM order_details WHERE order_id = ?", [orderId]);

            // Xóa order
            const [result] = await db.query(
                "DELETE FROM orders WHERE order_id = ?",
                [orderId]
            );

            if (result.affectedRows === 0) {
                return res.status(404).json({ message: "Không tìm thấy đơn hàng để xóa." });
            }

            res.status(200).json({
                message: "Xóa đơn hàng thành công!"
            });

        } catch (error) {
            console.error("Error deleting order:", error);
            res.status(500).json({
                message: "Lỗi khi xóa đơn hàng.",
                details: error.message
            });
        }
    }

};

module.exports = orderController;
