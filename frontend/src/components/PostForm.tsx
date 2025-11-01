'use client';
import { useState, useEffect } from 'react';
import axios from 'axios';
import Image from 'next/image';
import { X, Eye } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';

interface PostFormProps {
    postId?: number; // có thì là edit, không thì là create
    initialData?: {
        title: string;
        content: string;
        image_urls: string[];
    };
    mode: 'create' | 'edit';
}

export default function PostForm({ postId, initialData, mode }: PostFormProps) {
    const { data: session, status } = useSession({ required: true });
    const router = useRouter();

    const [title, setTitle] = useState(initialData?.title || '');
    const [content, setContent] = useState(initialData?.content || '');
    const [files, setFiles] = useState<File[]>([]);
    const [existingImages, setExistingImages] = useState<string[]>(initialData?.image_urls || []);
    const [previews, setPreviews] = useState<string[]>([]);
    const [error, setError] = useState('');
    const [isUploading, setIsUploading] = useState(false);
    const [showPostPreview, setShowPostPreview] = useState(false);
    const [selectedPreview, setSelectedPreview] = useState<string | null>(null);

    useEffect(() => {
        if (mode === 'edit' && initialData) {
            setTitle(initialData.title);
            setContent(initialData.content);
            setExistingImages(initialData.image_urls || []);
        }
    }, [initialData, mode]);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const selectedFiles = Array.from(e.target.files || []);
        if (selectedFiles.length > 0) {
            setFiles(prev => [...prev, ...selectedFiles]);
            const newPreviews = selectedFiles.map(file => URL.createObjectURL(file));
            setPreviews(prev => [...prev, ...newPreviews]);
        }
    };

    const removeImage = (index: number, type: 'new' | 'existing') => {
        if (type === 'new') {
            setFiles(prev => prev.filter((_, i) => i !== index));
            setPreviews(prev => prev.filter((_, i) => i !== index));
        } else {
            setExistingImages(prev => prev.filter((_, i) => i !== index));
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (!session?.accessToken) {
            setError("Authentication error. Please log in again.");
            return;
        }

        setIsUploading(true);
        const uploadedUrls: string[] = [];

        try {
            // 🔹 Upload ảnh mới lên Cloudinary
            for (const file of files) {
                const sigResponse = await axios.post(
                    `${process.env.NEXT_PUBLIC_API_URL}/api/media/sign-upload`,
                    {},
                    { headers: { 'Authorization': `Bearer ${session.accessToken}` } }
                );
                const { signature, timestamp, api_key } = sigResponse.data;

                const formData = new FormData();
                formData.append('file', file);
                formData.append('api_key', api_key);
                formData.append('timestamp', timestamp);
                formData.append('signature', signature);

                const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
                const uploadUrl = `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`;

                const cloudResponse = await axios.post(uploadUrl, formData);
                uploadedUrls.push(cloudResponse.data.secure_url);
            }

            const allImageUrls = [...existingImages, ...uploadedUrls];
            const postPayload = { title, content, image_urls: allImageUrls };

            if (mode === 'create') {
                await axios.post(
                    `${process.env.NEXT_PUBLIC_API_URL}/api/posts`,
                    postPayload,
                    { headers: { 'Authorization': `Bearer ${session.accessToken}` } }
                );
                alert("✅ Bài viết đã được đăng!");
            } else {
                await axios.put(
                    `${process.env.NEXT_PUBLIC_API_URL}/api/posts/${postId}`,
                    postPayload,
                    { headers: { 'Authorization': `Bearer ${session.accessToken}` } }
                );
                alert("✅ Bài viết đã được cập nhật!");
            }

            router.push('/');
        } catch (err) {
            console.error("Lỗi upload hoặc lưu bài:", err);
            setError("Upload hoặc lưu bài thất bại. Thử lại nhé!");
        } finally {
            setIsUploading(false);
        }
    };

    if (status === "loading") return <p>Loading...</p>;

    return (
        <div className="min-h-screen bg-gray-50 flex justify-center py-10 px-4 relative">
            {/* 🔍 Xem preview bài viết */}
            {showPostPreview && (
                <div className="fixed inset-0 bg-black/70 flex justify-center items-center z-50">
                    <div className="bg-white rounded-2xl p-8 max-w-3xl w-full mx-4 relative overflow-y-auto max-h-[90vh]">
                        <button
                            onClick={() => setShowPostPreview(false)}
                            className="absolute top-3 right-3 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-full p-2"
                        >
                            <X size={18} />
                        </button>
                        <h2 className="text-black text-3xl font-bold mb-4">{title || "Untitled Post"}</h2>
                        <p className="text-black whitespace-pre-line mb-4">{content || "(No content yet)"}</p>

                        {[...existingImages, ...previews].length > 0 && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                {[...existingImages, ...previews].map((src, index) => (
                                    <Image
                                        key={index}
                                        src={src}
                                        alt={`preview-${index}`}
                                        width={400}
                                        height={300}
                                        className="rounded-lg object-cover border"
                                    />
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* 🖼️ Xem preview ảnh riêng */}
            {selectedPreview && (
                <div className="fixed inset-0 bg-black/80 flex justify-center items-center z-50">
                    <div className="relative">
                        <Image
                            src={selectedPreview}
                            alt="Preview"
                            width={800}
                            height={600}
                            className="rounded-lg shadow-lg max-h-[90vh] object-contain"
                        />
                        <button
                            onClick={() => setSelectedPreview(null)}
                            className="absolute top-2 right-2 bg-white/80 text-black rounded-full p-2 hover:bg-white"
                        >
                            <X size={20} />
                        </button>
                    </div>
                </div>
            )}

            {/* 🧩 Form */}
            <form onSubmit={handleSubmit} className="bg-white shadow-lg rounded-2xl p-8 w-full max-w-2xl">
                {/* ❌ Nút X góc trên cùng */}
                <button
                    type="button"
                    onClick={() => router.push('/')}
                    className="absolute top-4 right-4 bg-gray-100 hover:bg-gray-200 hover:text-red-500 text-gray-600 rounded-full p-2 transition"
                    title="Cancel and return"
                >
                    <X size={20} />
                </button>
                <h1 className="text-3xl font-semibold mb-6 text-center text-gray-800">
                    {mode === 'create' ? "📝 Create New Post" : "✏️ Edit Post"}
                </h1>

                {error && (
                    <div className="text-red-600 bg-red-50 border border-red-200 rounded-lg p-3 mb-4">
                        {error}
                    </div>
                )}

                <div className="mb-4">
                    <label className="block font-medium mb-1 text-gray-700">Title</label>
                    <input
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        required
                        className="w-full p-3 border rounded-lg text-black focus:ring-2 focus:ring-green-400 focus:outline-none"
                        placeholder="Enter your post title..."
                    />
                </div>

                <div className="mb-4">
                    <label className="block font-medium mb-1 text-gray-700">Content</label>
                    <textarea
                        value={content}
                        onChange={(e) => setContent(e.target.value)}
                        required
                        rows={8}
                        className="w-full p-3 border rounded-lg text-black focus:ring-2 focus:ring-green-400 focus:outline-none"
                        placeholder="Write something interesting..."
                    ></textarea>
                </div>

                {/* 🖼️ Ảnh hiện có */}
                {existingImages.length > 0 && (
                    <div className="mb-6">
                        <p className="font-medium mb-2 text-gray-700">Ảnh hiện có:</p>
                        <div className="flex flex-wrap gap-4">
                            {existingImages.map((url, index) => (
                                <div key={index} className="relative">
                                    <Image
                                        src={url}
                                        alt={`existing-${index}`}
                                        width={200}
                                        height={150}
                                        className="rounded-lg border object-cover"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => removeImage(index, 'existing')}
                                        className="absolute top-1 right-1 bg-white/80 text-red-500 rounded-full p-1 hover:bg-white"
                                    >
                                        <X size={16} />
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                <div className="mb-4">
                    <label className="block font-medium mb-1 text-gray-700">Upload Images</label>
                    <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handleFileChange}
                        className="w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4
                        file:rounded-full file:border-0 file:font-semibold
                        file:bg-green-50 file:text-green-700 hover:file:bg-green-100"
                    />
                </div>

                {/* 📂 Danh sách file */}
                {files.length > 0 && (
                    <ul className="mb-6 border rounded-lg divide-y divide-gray-100">
                        {files.map((file, index) => (
                            <li key={index} className="flex justify-between items-center p-2">
                                <span className="truncate text-gray-700">{file.name}</span>
                                <div className="flex gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setSelectedPreview(previews[index])}
                                        className="text-blue-600 hover:text-blue-800"
                                    >
                                        <Eye size={18} />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => removeImage(index, 'new')}
                                        className="text-red-500 hover:text-red-700"
                                    >
                                        <X size={18} />
                                    </button>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}

                <div className="flex flex-col sm:flex-row gap-3">
                    <button
                        type="button"
                        onClick={() => setShowPostPreview(true)}
                        className="flex-1 py-3 bg-gray-200 text-gray-800 text-lg rounded-lg font-medium hover:bg-gray-300 transition"
                    >
                        Preview Post
                    </button>
                    <button
                        type="submit"
                        disabled={isUploading}
                        className="flex-1 py-3 bg-green-600 text-white text-lg rounded-lg font-medium
                        hover:bg-green-700 transition-all disabled:bg-gray-400 disabled:cursor-not-allowed"
                    >
                        {isUploading ? 'Saving...' : (mode === 'create' ? 'Publish' : 'Update')}
                    </button>
                </div>
            </form>
        </div>
    );
}
