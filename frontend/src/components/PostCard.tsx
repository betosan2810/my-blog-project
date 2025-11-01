'use client';
import { useSession } from "next-auth/react";
import { useState, useEffect } from "react";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import ImageModal from "./ImageModal";
import axios from "axios";
import { AiOutlineLike } from "react-icons/ai";
import { Edit, MoreHorizontal, Trash2 } from 'lucide-react';
import Link from 'next/link';
interface PostCardProps {
    id: number;
    title: string;
    content: string;
    author?: string;
    created_at?: string;
    image_urls?: string[];
    user_id?: number; // thêm để gửi khi reaction
    authorId?: number; // Đảm bảo props này được truyền vào
    onPostDeleted?: (postId: number) => void; // Hàm callback để cập nhật UI
}

const reactionsList = [
    { emoji: "👍", label: "Thích" },
    { emoji: "❤️", label: "Yêu thích" },
    { emoji: "😂", label: "Haha" },
    { emoji: "😢", label: "Buồn" },
    { emoji: "😡", label: "Tức giận" },
];

export default function PostCard({
    id,
    title,
    content,
    author,
    created_at,
    image_urls,
    authorId,
    onPostDeleted,
}: PostCardProps) {
    const { data: session } = useSession();
    const user_id = session?.user?.id; // hoặc session?.user?.sub nếu dùng JWT mặc định
    const [selectedReaction, setSelectedReaction] = useState<string | null>(null);
    const [showReactions, setShowReactions] = useState(false);
    const [reactionStats, setReactionStats] = useState<Record<string, number>>({});
    const [totalReactions, setTotalReactions] = useState(0);
    const [isSending, setIsSending] = useState(false);
    const [selectedImage, setSelectedImage] = useState<string | null>(null);

    const [menuOpen, setMenuOpen] = useState(false); // State cho menu options

    // Kiểm tra xem người dùng hiện tại có phải tác giả không
    // session.user.id có thể là string, ép sang number để so sánh an toàn
    const isAuthor = Number(session?.user?.id) === authorId;
    // 🧠 Fetch dữ liệu cảm xúc khi load bài viết
    console.log("Session user:", session?.user);
    console.log("Author ID:", authorId);
    useEffect(() => {
        const fetchReactions = async () => {
            try {
                // 1️⃣ Lấy thống kê cảm xúc
                const res = await fetch(`http://localhost:5000/api/reactions/${id}`);
                if (res.ok) {
                    const data = await res.json();
                    setReactionStats(data.reactions || {});
                    setTotalReactions(data.total || 0);
                }

                // 2️⃣ Lấy cảm xúc của user hiện tại
                const userRes = await fetch(`http://localhost:5000/api/reactions/user/${user_id}/${id}`);
                if (userRes.ok) {
                    const userData = await userRes.json();
                    setSelectedReaction(userData.emoji);
                }
            } catch (err) {
                console.error("Lỗi khi lấy reactions:", err);
            }
        };
        fetchReactions();
    }, [id, user_id]);

    const getReactionColor = (emoji: string) => {
        switch (emoji) {
            case "👍":
                return "text-blue-600 font-semibold";
            case "❤️":
                return "text-red-500 font-semibold";
            case "😂":
                return "text-yellow-500 font-semibold";
            case "😢":
                return "text-purple-500 font-semibold";
            case "😡":
                return "text-red-700 font-semibold";
            default:
                return "text-blue-600 font-semibold";
        }
    };

    // 🧡 Gửi cảm xúc
    const handleReaction = async (emoji: string) => {
        if (!user_id) return;
        if (isSending) return;
        setIsSending(true);

        try {
            // Nếu đã chọn và bấm lại → xóa
            if (selectedReaction === emoji) {
                await fetch(`http://localhost:5000/api/reactions/${user_id}/${id}`, {
                    method: "DELETE",
                });
                setSelectedReaction(null);
            } else {
                await fetch("http://localhost:5000/api/reactions/", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ post_id: id, user_id, emoji }),
                });
                setSelectedReaction(emoji);
            }

            // Cập nhật thống kê
            const updated = await fetch(`http://localhost:5000/api/reactions/${id}`);
            const data = await updated.json();
            setReactionStats(data.reactions || {});
            setTotalReactions(data.total || 0);
        } catch (error) {
            console.error("Lỗi khi gửi reaction:", error);
        } finally {
            setIsSending(false);
        }
    };

    const handleDelete = async () => {
        if (!window.confirm("Bạn có chắc chắn muốn xóa bài viết này không?")) {
            return;
        }

        try {
            await axios.delete(
                `${process.env.NEXT_PUBLIC_API_URL}/api/posts/${id}`,
                {
                    headers: { 'Authorization': `Bearer ${session?.accessToken}` }
                }
            );
            // Gọi hàm callback từ component cha để xóa post khỏi state
            if (onPostDeleted) onPostDeleted(id);
        } catch (error) {
            console.error("Failed to delete post:", error);
            alert("Xóa bài viết thất bại.");
        }
    };

    return (
        <div className="bg-white shadow-md rounded-2xl p-4 border border-gray-200 hover:shadow-lg transition-all duration-300">
            {/* Header */}
            <div className="flex justify-between items-start mb-3 relative">
                <div className="flex items-center mb-3">
                    <Image
                        src="/avatar.png"
                        alt="Avatar"
                        width={40}
                        height={40}
                        className="rounded-full border"
                    />
                    <div className="ml-3">
                        <p className="font-semibold text-gray-800">{author || "Người dùng ẩn danh"}</p>
                        <p className="text-xs text-gray-500">
                            {created_at ? new Date(created_at).toLocaleString() : "Vừa xong"}
                        </p>
                    </div>
                </div>

                {/* NÚT MENU OPTIONS (chỉ hiển thị cho tác giả) */}
                {isAuthor && (
                    <div className="relative">
                        <button onClick={() => setMenuOpen(!menuOpen)} className="absolute right-0.5 p-2 rounded-full text-black hover:bg-gray-100">
                            <MoreHorizontal size={20} />
                        </button>
                        {menuOpen && (
                            <div className="absolute right-0 mt-2 w-40 bg-white border rounded-md shadow-lg z-10">
                                {isAuthor && menuOpen && (
                                    <ul className="py-1">
                                        <li>
                                            <Link
                                                href={`/posts/edit/${id}`}
                                                className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 flex items-center gap-2"
                                                onClick={() => setMenuOpen(false)}
                                            >
                                                <Edit size={16} /> Chỉnh sửa
                                            </Link>
                                        </li>
                                        <li>
                                            <button
                                                onClick={() => {
                                                    handleDelete();
                                                    setMenuOpen(false);
                                                }}
                                                className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 flex items-center gap-2"
                                            >
                                                <Trash2 size={16} /> Xóa bài viết
                                            </button>
                                        </li>
                                    </ul>
                                )}
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Nội dung bài viết */}
            <div className="mb-3 text-gray-800">
                {title && <h3 className="font-semibold text-lg mb-1">{title}</h3>}
                <p className="whitespace-pre-line">{content}</p>
            </div>

            {/* Ảnh (nếu có) */}
            {image_urls && image_urls.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2 rounded-lg overflow-hidden">
                    {image_urls.map((url, i) => (
                        // 💡 BƯỚC 3: THÊM onClick VÀ CSS CHO BIẾT CÓ THỂ CLICK
                        <div
                            key={i}
                            className="relative w-full h-64 cursor-pointer hover:opacity-90 transition-opacity"
                            onClick={() => setSelectedImage(url)} // Khi click, set ảnh được chọn
                        >
                            <Image
                                src={url}
                                alt={`Post image ${i + 1}`}
                                fill
                                className="object-cover"
                            />
                        </div>
                    ))}
                </div>
            )}

            {/* Footer */}
            <div className="flex justify-between items-center mt-4 text-gray-500 text-sm relative">
                {/* Nút cảm xúc */}
                <div
                    className="relative"
                    onMouseEnter={() => setShowReactions(true)}
                    onMouseLeave={() => setShowReactions(false)}
                >
                    <button
                        onClick={() => {
                            if (selectedReaction) {
                                handleReaction(selectedReaction); // nếu đã có → bỏ
                            } else {
                                handleReaction("👍"); // mặc định Like
                            }
                        }}
                        className={`transition flex items-center gap-1 px-2 py-1 rounded-md ${selectedReaction
                            ? getReactionColor(selectedReaction)
                            : "hover:text-blue-600"
                            }`}
                    >
                        {selectedReaction ? (
                            <>
                                <span className="text-xl">{selectedReaction}</span>
                                <span>
                                    {reactionsList.find((r) => r.emoji === selectedReaction)?.label ||
                                        "Thích"}
                                </span>
                            </>
                        ) : (
                            <>
                                <span className="text-xl">
                                    <AiOutlineLike />
                                </span>
                                <span>Thích</span>
                            </>
                        )}
                    </button>

                    {/* Hiệu ứng emoji nổi */}
                    <AnimatePresence>
                        {showReactions && (
                            <motion.div
                                className="absolute -top-14 left-0 flex gap-2 bg-white border border-gray-200 shadow-lg rounded-full px-3 py-2"
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: 10 }}
                            >
                                {reactionsList.map((r) => (
                                    <motion.button
                                        key={r.emoji}
                                        whileHover={{ scale: 1.4, y: -4 }}
                                        onClick={() => handleReaction(r.emoji)}
                                        className="text-2xl hover:cursor-pointer"
                                    >
                                        {r.emoji}
                                    </motion.button>
                                ))}
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>

                {/* AnimatePresence giúp hiệu ứng exit hoạt động */}
                <AnimatePresence>
                    {selectedImage && (
                        <ImageModal
                            imageUrl={selectedImage}
                            onClose={() => setSelectedImage(null)} // Khi đóng, set lại state về null
                        />
                    )}
                </AnimatePresence>

                {/* Nút bị khóa */}
                {/* Hiển thị tổng cảm xúc */}
                {totalReactions > 0 && (
                    <div className="flex items-center gap-1 text-gray-600">
                        {Object.entries(reactionStats)
                            .slice(0, 2)
                            .map(([emoji]) => (
                                <span key={emoji} className="text-xs">
                                    {emoji}
                                </span>
                            ))}
                        <span className="ml-1 font-medium">
                            {totalReactions.toLocaleString()}
                        </span>
                    </div>
                )}
            </div>
        </div>
    );
}
