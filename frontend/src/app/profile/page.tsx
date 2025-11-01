'use client';
import { useSession } from "next-auth/react";
import Image from "next/image";
import { useRouter } from "next/navigation";

export default function ProfilePage() {
    const { data: session, status } = useSession({ required: true });
    const router = useRouter();

    if (status === "loading") return <p>Loading...</p>;
    if (!session) {
        router.push("/login");
        return null;
    }

    const user = session.user;

    return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 dark:bg-gray-900 transition-colors">
            <div className="bg-white dark:bg-gray-800 p-8 rounded-2xl shadow-lg w-full max-w-md">
                <div className="flex flex-col items-center gap-4">
                    <Image
                        src={user.image || "/default-avatar.png"}
                        alt="avatar"
                        width={100}
                        height={100}
                        className="rounded-full border"
                    />
                    <h2 className="text-2xl font-semibold text-gray-800 dark:text-gray-100">
                        {user.name}
                    </h2>
                    <p className="text-gray-500 dark:text-gray-400">{user.email}</p>

                    <button
                        onClick={() => router.push("/profile/edit")}
                        className="mt-4 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition"
                    >
                        Edit Profile
                    </button>
                </div>
            </div>
        </div>
    );
}
