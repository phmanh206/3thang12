// /src/pages/OrdersScreen.js
import React, { useEffect, useState } from "react";
import { Plus, Eye, Edit, Trash2, Truck } from "lucide-react";
import { getOrders, getOrderById, updateOrderStatus, deleteOrder } from "../services/api";

export const OrdersScreen = ({ setPath, currentUserId, userRoleName }) => {
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshTrigger, setRefreshTrigger] = useState(0);
    const [selectedOrderId, setSelectedOrderId] = useState(null);
    const [orderDetails, setOrderDetails] = useState(null);
    const [showDetails, setShowDetails] = useState(false);

    // Define role permissions
    const rolePermissions = {
        'Owner': { canCreate: true, canEdit: true, canDelete: true, canApprove: true, canUpdateStatus: true, canView: true },
        'Sales': { canCreate: true, canEdit: true, canDelete: false, canApprove: false, canUpdateStatus: false, canView: true },
        'Online Sales': { canCreate: true, canEdit: true, canDelete: false, canApprove: false, canUpdateStatus: false, canView: true },
        'Warehouse': { canCreate: false, canEdit: false, canDelete: false, canApprove: false, canUpdateStatus: false, canView: true },
        'Shipper': { canCreate: false, canEdit: false, canDelete: false, canApprove: false, canUpdateStatus: true, canView: true },
    };

    const currentPermissions = rolePermissions[userRoleName] || { canCreate: false, canEdit: false, canDelete: false, canApprove: false, canUpdateStatus: false, canView: false };

    const fetchOrders = async () => {
        setLoading(true);
        try {
            const data = await getOrders();
            setOrders(data);
        } catch (err) {
            console.error("Error loading orders:", err);
            alert("Lỗi tải danh sách đơn hàng: " + err.message);
        } finally {
            setLoading(false);
        }
    };

    const handleViewDetails = async (orderId) => {
        try {
            const data = await getOrderById(orderId);
            setOrderDetails(data);
            setSelectedOrderId(orderId);
            setShowDetails(true);
        } catch (err) {
            alert("Lỗi tải chi tiết đơn hàng: " + err.message);
        }
    };

    const handleEdit = (orderId) => {
        setPath(`/orders/${orderId}/edit`);
    };

    const handleDelete = async (orderId) => {
        if (!window.confirm(`Bạn chắc chắn muốn xóa đơn hàng ${orderId}?`)) return;

        try {
            await deleteOrder(orderId);
            alert("Đã xóa đơn hàng thành công!");
            setRefreshTrigger(prev => prev + 1);
        } catch (err) {
            alert("Lỗi xóa đơn hàng: " + err.message);
        }
    };

    const handleUpdateStatus = async (orderId, currentStatus) => {
        const statuses = ["Đang Giao", "Hoàn Thành", "Hủy"];
        const newStatus = window.prompt(
            `Cập nhật trạng thái (hiện tại: ${currentStatus}):\n${statuses.join(", ")}`,
            currentStatus
        );

        if (!newStatus || newStatus === currentStatus) return;

        try {
            await updateOrderStatus(orderId, newStatus);
            alert("Cập nhật trạng thái thành công!");
            setRefreshTrigger(prev => prev + 1);
        } catch (err) {
            alert("Lỗi cập nhật trạng thái: " + err.message);
        }
    };

    useEffect(() => {
        fetchOrders();
    }, [refreshTrigger]);

    if (loading)
        return (
            <p className="p-6 text-center text-xl">Đang tải đơn hàng...</p>
        );

    return (
        <div className="space-y-6 p-4 md:p-6">

            {/* HEADER */}
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-3xl font-bold">Quản lý Đơn hàng</h1>
                    <p className="text-sm text-gray-600 mt-1">Vai trò: <span className="font-semibold">{userRoleName}</span></p>
                </div>

                <div className="flex gap-2">
                    <button
                        onClick={() => setRefreshTrigger(prev => prev + 1)}
                        className="bg-gray-600 text-white px-4 py-2 rounded-lg shadow hover:bg-gray-700"
                    >
                        🔄 Làm mới
                    </button>
                    {currentPermissions.canCreate && (
                        <button
                            onClick={() => setPath("/orders/create")}
                            className="bg-blue-600 text-white px-4 py-2 rounded-lg shadow hover:bg-blue-700 flex items-center gap-2"
                        >
                            <Plus size={18} />
                            Tạo đơn hàng
                        </button>
                    )}
                </div>
            </div>

            {/* TABLE */}
            <div className="bg-white p-4 rounded-xl shadow-md">
                <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                        <tr>
                            <th className="px-6 py-3 text-left font-medium">Mã đơn</th>
                            <th className="px-6 py-3 text-left font-medium">Khách hàng</th>
                            <th className="px-6 py-3 text-left font-medium">Ngày đặt</th>
                            <th className="px-6 py-3 text-left font-medium">Tổng tiền</th>
                            <th className="px-6 py-3 text-left font-medium">Phí ship</th>
                            <th className="px-6 py-3 text-left font-medium">Trạng thái</th>
                            <th className="px-6 py-3 text-right font-medium">Hành động</th>
                        </tr>
                    </thead>

                    <tbody className="divide-y divide-gray-100">
                        {orders.map((o) => (
                            <tr key={o.id} className="hover:bg-gray-50">

                                {/* Mã đơn */}
                                <td className="px-6 py-4 text-blue-600 font-semibold">
                                    {o.id}
                                </td>

                                {/* Tên khách hàng */}
                                <td className="px-6 py-4">
                                    {o.customerName}
                                </td>

                                {/* Ngày đặt */}
                                <td className="px-6 py-4">
                                    {o.orderDate}
                                </td>

                                {/* Tổng tiền */}
                                <td className="px-6 py-4">
                                    {Number(o.totalAmount).toLocaleString()} đ
                                </td>

                                {/* Phí giao hàng */}
                                <td className="px-6 py-4">
                                    0 đ
                                </td>

                                {/* Trạng thái */}
                                <td className="px-6 py-4">
                                    <span className={`px-3 py-1 rounded-full text-sm font-semibold ${
                                        o.status === 'Hoàn Thành' ? 'bg-green-100 text-green-800' :
                                        o.status === 'Đang Giao' ? 'bg-blue-100 text-blue-800' :
                                        o.status === 'Chờ Duyệt' ? 'bg-yellow-100 text-yellow-800' :
                                        'bg-red-100 text-red-800'
                                    }`}>
                                        {o.status}
                                    </span>
                                </td>

                                {/* Nút hành động */}
                                <td className="px-6 py-4 text-right flex gap-2 justify-end">
                                    <button
                                        onClick={() => handleViewDetails(o.id)}
                                        className="text-blue-600 hover:text-blue-800 p-2 rounded-lg hover:bg-blue-50"
                                        title="Xem chi tiết"
                                    >
                                        <Eye size={20} />
                                    </button>
                                    {currentPermissions.canEdit && (
                                        <button
                                            onClick={() => handleEdit(o.id)}
                                            className="text-indigo-600 hover:text-indigo-800 p-2 rounded-lg hover:bg-indigo-50"
                                            title="Sửa"
                                        >
                                            <Edit size={20} />
                                        </button>
                                    )}
                                    {currentPermissions.canDelete && (
                                        <button
                                            onClick={() => handleDelete(o.id)}
                                            className="text-red-600 hover:text-red-800 p-2 rounded-lg hover:bg-red-50"
                                            title="Xóa"
                                        >
                                            <Trash2 size={20} />
                                        </button>
                                    )}
                                    {currentPermissions.canUpdateStatus && o.status !== 'Hoàn Thành' && (
                                        <button
                                            onClick={() => handleUpdateStatus(o.id, o.status)}
                                            className="text-green-600 hover:text-green-800 p-2 rounded-lg hover:bg-green-50"
                                            title="Cập nhật trạng thái giao"
                                        >
                                            <Truck size={20} />
                                        </button>
                                    )}
                                </td>

                            </tr>
                        ))}
                    </tbody>
                </table>

                {orders.length === 0 && (
                    <p className="text-center py-4 text-gray-500">
                        Không có đơn hàng nào.
                    </p>
                )}
            </div>

            {/* ORDER DETAILS MODAL */}
            {showDetails && orderDetails && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-lg shadow-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
                        <div className="sticky top-0 bg-gray-50 p-6 border-b flex justify-between items-center">
                            <h2 className="text-2xl font-bold">Chi tiết đơn hàng {orderDetails.id}</h2>
                            <button 
                                onClick={() => setShowDetails(false)}
                                className="text-gray-500 hover:text-gray-700 text-2xl"
                            >
                                ×
                            </button>
                        </div>

                        <div className="p-6 space-y-6">
                            {/* Thông tin cơ bản */}
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <p className="text-sm text-gray-600">Mã đơn</p>
                                    <p className="font-semibold text-lg">{orderDetails.id}</p>
                                </div>
                                <div>
                                    <p className="text-sm text-gray-600">Trạng thái</p>
                                    <p className="font-semibold text-lg">{orderDetails.status}</p>
                                </div>
                                <div>
                                    <p className="text-sm text-gray-600">Khách hàng</p>
                                    <p className="font-semibold">{orderDetails.customerName}</p>
                                </div>
                                <div>
                                    <p className="text-sm text-gray-600">Số điện thoại</p>
                                    <p className="font-semibold">{orderDetails.phone}</p>
                                </div>
                                <div>
                                    <p className="text-sm text-gray-600">Ngày đặt</p>
                                    <p className="font-semibold">{orderDetails.orderDate}</p>
                                </div>
                                <div>
                                    <p className="text-sm text-gray-600">Nhân viên bán hàng</p>
                                    <p className="font-semibold">{orderDetails.staffName}</p>
                                </div>
                            </div>

                            {/* Chi tiết sản phẩm */}
                            <div>
                                <h3 className="font-bold text-lg mb-3">Sản phẩm</h3>
                                <table className="w-full text-sm border-collapse">
                                    <thead>
                                        <tr className="bg-gray-100">
                                            <th className="border px-3 py-2 text-left">Tên sản phẩm</th>
                                            <th className="border px-3 py-2 text-right">Số lượng</th>
                                            <th className="border px-3 py-2 text-right">Giá</th>
                                            <th className="border px-3 py-2 text-right">Tổng</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {orderDetails.items && orderDetails.items.map((item, idx) => (
                                            <tr key={idx} className="hover:bg-gray-50">
                                                <td className="border px-3 py-2">{item.product_name}</td>
                                                <td className="border px-3 py-2 text-right">{item.quantity}</td>
                                                <td className="border px-3 py-2 text-right">{Number(item.price_at_order).toLocaleString()} đ</td>
                                                <td className="border px-3 py-2 text-right font-semibold">{Number(item.totalPrice).toLocaleString()} đ</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            {/* Tính toán giá */}
                            <div className="border-t pt-4 space-y-2">
                                <div className="flex justify-between">
                                    <span>Tổng cộng:</span>
                                    <span className="font-semibold">{Number(orderDetails.subtotal).toLocaleString()} đ</span>
                                </div>
                                <div className="flex justify-between">
                                    <span>Phí giao hàng:</span>
                                    <span className="font-semibold">{Number(orderDetails.shipping_cost || 0).toLocaleString()} đ</span>
                                </div>
                                <div className="flex justify-between text-lg font-bold bg-blue-50 p-3 rounded">
                                    <span>Thành tiền:</span>
                                    <span className="text-blue-600">{Number(orderDetails.totalAmount).toLocaleString()} đ</span>
                                </div>
                            </div>

                            {/* Nút hành động */}
                            <div className="flex gap-3 pt-4 border-t">
                                {currentPermissions.canEdit && (
                                    <button
                                        onClick={() => {
                                            setShowDetails(false);
                                            handleEdit(orderDetails.id);
                                        }}
                                        className="flex-1 bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700"
                                    >
                                        ✏️ Chỉnh sửa
                                    </button>
                                )}
                                {currentPermissions.canUpdateStatus && orderDetails.status !== 'Hoàn Thành' && (
                                    <button
                                        onClick={() => {
                                            setShowDetails(false);
                                            handleUpdateStatus(orderDetails.id, orderDetails.status);
                                        }}
                                        className="flex-1 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700"
                                    >
                                        🚚 Cập nhật trạng thái
                                    </button>
                                )}
                                <button
                                    onClick={() => setShowDetails(false)}
                                    className="flex-1 bg-gray-300 text-gray-800 px-4 py-2 rounded-lg hover:bg-gray-400"
                                >
                                    Đóng
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
