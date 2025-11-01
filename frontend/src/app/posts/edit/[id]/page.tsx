'use client';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import axios from 'axios';
import PostForm from '@/components/PostForm';

export default function EditPostPage() {
    const { id } = useParams();
    const [data, setData] = useState(null);

    useEffect(() => {
        const fetchPost = async () => {
            const res = await axios.get(`${process.env.NEXT_PUBLIC_API_URL}/api/posts/${id}`);
            setData(res.data);
        };
        fetchPost();
    }, [id]);

    if (!data) return <p>Đang tải...</p>;
    return <PostForm mode="edit" postId={Number(id)} initialData={data} />;
}
