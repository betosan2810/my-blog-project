from flask import Blueprint, jsonify, request
from app.models import Post, PostImage
from app import db
from .decorators import token_required

# Khởi tạo Blueprint
posts_bp = Blueprint("posts", __name__)


# 🟩 Lấy tất cả bài viết
@posts_bp.route("/", methods=["GET"])
def get_posts():
    search_query = request.args.get("search", "").strip()  # lấy ?search=... từ URL

    # Nếu có từ khóa tìm kiếm thì lọc theo title hoặc content
    if search_query:
        posts = (
            Post.query.filter(
                (Post.title.ilike(f"%{search_query}%"))
                | (Post.content.ilike(f"%{search_query}%"))
            )
            .order_by(Post.created_at.desc())
            .all()
        )
    else:
        posts = Post.query.order_by(Post.created_at.desc()).all()

    posts_list = []
    for post in posts:
        images = PostImage.query.filter_by(post_id=post.id).all()
        image_urls = [img.url for img in images]

        posts_list.append(
            {
                "id": post.id,
                "title": post.title,
                "content": post.content,
                "video_url": post.video_url,
                "image_urls": image_urls,
                "created_at": post.created_at.isoformat(),
                "author": post.author.username if post.author else None,
                "author_id": post.author.id if post.author else None,
            }
        )

    return jsonify(posts_list)


# 🟩 Tạo bài viết mới (yêu cầu token)
@posts_bp.route("", methods=["POST"])
@token_required
def create_post(current_user):
    data = request.get_json()

    if not data or not data.get("title") or not data.get("content"):
        return jsonify({"message": "Missing title or content"}), 400

    # Tạo bài viết mới
    new_post = Post(
        title=data["title"],
        content=data["content"],
        video_url=data.get("video_url"),
        author=current_user,
    )
    db.session.add(new_post)
    db.session.flush()  # flush để có ID của post trước khi commit

    # Thêm danh sách ảnh (nếu có)
    image_urls = data.get("image_urls", [])
    if isinstance(image_urls, list):
        for url in image_urls:
            new_image = PostImage(url=url, post_id=new_post.id)
            db.session.add(new_image)

    db.session.commit()

    return (
        jsonify({"message": "Post created successfully", "post_id": new_post.id}),
        201,
    )


# 🟩 Lấy chi tiết một bài viết theo id
@posts_bp.route("/<int:post_id>", methods=["GET"])
def get_post(post_id):
    post = Post.query.get_or_404(post_id)
    images = PostImage.query.filter_by(post_id=post.id).all()
    image_urls = [img.url for img in images]

    return jsonify(
        {
            "id": post.id,
            "title": post.title,
            "content": post.content,
            "video_url": post.video_url,
            "image_urls": image_urls,
            "created_at": post.created_at.isoformat(),
            "author": post.author.username if post.author else None,
            "author_id": post.author.id if post.author else None,
        }
    )


# 🟩 Xóa bài viết theo id (yêu cầu token)
@posts_bp.route("/<int:post_id>", methods=["DELETE"])
@token_required
def delete_post(current_user, post_id):
    post_to_delete = Post.query.get(post_id)
    if not post_to_delete:
        return jsonify({"message": "Post not found"}), 404

    if post_to_delete.author.id != current_user.id:
        return jsonify({"message": "Unauthorized"}), 403

    # 🧹 Xóa tất cả ảnh liên quan
    PostImage.query.filter_by(post_id=post_id).delete()

    db.session.delete(post_to_delete)
    db.session.commit()

    return jsonify({"message": "Post deleted successfully"}), 200


# 🟦 CẬP NHẬT BÀI VIẾT HIỆN CÓ (yêu cầu token và quyền sở hữu)
@posts_bp.route("/<int:post_id>", methods=["PUT"])
@token_required
def update_post(current_user, post_id):
    post_to_update = Post.query.get(post_id)

    # 1. Kiểm tra nếu bài viết không tồn tại
    if not post_to_update:
        return jsonify({"message": "Post not found"}), 404

    # 2. KIỂM TRA QUYỀN SỞ HỮU
    # Chỉ chủ bài viết mới được phép chỉnh sửa
    if post_to_update.author.id != current_user.id:
        return (
            jsonify({"message": "Unauthorized to edit this post"}),
            403,
        )  # 403 Forbidden

    # 3. Lấy dữ liệu từ request body
    data = request.get_json()

    # 4. Cập nhật các trường (nếu có trong request)
    post_to_update.title = data.get("title", post_to_update.title)
    post_to_update.content = data.get("content", post_to_update.content)
    post_to_update.video_url = data.get("video_url", post_to_update.video_url)

    image_urls = data.get("image_urls", None)
    if image_urls is not None:
        # 🧹 Xóa toàn bộ ảnh cũ
        PostImage.query.filter_by(post_id=post_id).delete()

        # ➕ Thêm lại ảnh mới
        for url in image_urls:
            new_img = PostImage(url=url, post_id=post_id)
            db.session.add(new_img)

    db.session.commit()

    return jsonify({"message": "Post updated successfully"}), 200


# 🟦 THÊM ẢNH CHO BÀI VIẾT (chỉ chủ bài viết mới được thêm)
@posts_bp.route("/<int:post_id>/images", methods=["POST"])
@token_required
def add_image_to_post(current_user, post_id):
    post = Post.query.get(post_id)
    if not post:
        return jsonify({"message": "Post not found"}), 404

    if post.author.id != current_user.id:
        return jsonify({"message": "Unauthorized"}), 403

    data = request.get_json()
    new_image_urls = data.get("image_urls", [])

    if not isinstance(new_image_urls, list) or len(new_image_urls) == 0:
        return jsonify({"message": "No image URLs provided"}), 400

    for url in new_image_urls:
        new_image = PostImage(url=url, post_id=post.id)
        db.session.add(new_image)

    db.session.commit()

    return jsonify({"message": "Images added successfully"}), 201


# 🟦 XÓA MỘT ẢNH CỤ THỂ KHỎI BÀI VIẾT (chỉ chủ bài viết mới được xóa)
@posts_bp.route("/images/<int:image_id>", methods=["DELETE"])
@token_required
def delete_post_image(current_user, image_id):
    image = PostImage.query.get(image_id)
    if not image:
        return jsonify({"message": "Image not found"}), 404

    post = Post.query.get(image.post_id)
    if not post or post.author.id != current_user.id:
        return jsonify({"message": "Unauthorized"}), 403

    db.session.delete(image)
    db.session.commit()

    return jsonify({"message": "Image deleted successfully"}), 200
