document.addEventListener('DOMContentLoaded', () => {
    document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') {
            event.preventDefault();
            window.location.href = '/upload';
        }
    });

    const fileListWrapper = document.getElementById('file-list-wrapper');
    const uploadRedirectButton = document.getElementById('upload-tab-btn');
    const imagesButton = document.getElementById('images-tab-btn');

    const params = new URLSearchParams(window.location.search);
    let currentPage = Number(params.get('page')) || 1;
    if (currentPage < 1) currentPage = 1;

    const formatSize = (bytes) => {
        if (bytes >= 1024 * 1024) {
            return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
        }
        return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    };

    const fetchImages = async (page) => {
        try {
            const response = await fetch(`/api/images?page=${page}`);
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }
            return await response.json();
        } catch (err) {
            console.error('Failed to load image list:', err);
            return {
                images: [],
                page,
                has_next: false,
                has_prev: page > 1,
            };
        }
    };

    const deleteImage = async (filename) => {
        try {
            const response = await fetch(`/api/images/${encodeURIComponent(filename)}`, {
                method: 'DELETE',
            });
            return response.ok;
        } catch (err) {
            console.error('Failed to delete image:', err);
            return false;
        }
    };

    const goToPage = (page) => {
        window.location.href = `/images?page=${page}`;
    };

    const renderPagination = ({ page, has_next, has_prev }) => {
        const pagination = document.createElement('div');
        pagination.className = 'pagination';

        const prevButton = document.createElement('button');
        prevButton.type = 'button';
        prevButton.textContent = 'Previous page';
        prevButton.disabled = !has_prev;
        prevButton.addEventListener('click', () => goToPage(page - 1));

        const pageInfo = document.createElement('span');
        pageInfo.className = 'pagination__page';
        pageInfo.textContent = `Page ${page}`;

        const nextButton = document.createElement('button');
        nextButton.type = 'button';
        nextButton.textContent = 'Next page';
        nextButton.disabled = !has_next;
        nextButton.addEventListener('click', () => goToPage(page + 1));

        pagination.appendChild(prevButton);
        pagination.appendChild(pageInfo);
        pagination.appendChild(nextButton);

        fileListWrapper.appendChild(pagination);
    };

    const renderImages = (data) => {
        const images = data.images || [];
        fileListWrapper.innerHTML = '';

        if (images.length === 0) {
            fileListWrapper.innerHTML =
                '<p class="upload__promt" style="text-align: center; margin-top: 50px;">No images uploaded yet.</p>';

            if (data.has_prev) {
                renderPagination(data);
            }

            return;
        }

        const container = document.createElement('div');
        container.className = 'file-list-container';

        const header = document.createElement('div');
        header.className = 'file-list-header';
        header.innerHTML = `
            <div class="file-col file-col-name">Name</div>
            <div class="file-col file-col-url">Url</div>
            <div class="file-col file-col-delete">Delete</div>
        `;
        container.appendChild(header);

        const list = document.createElement('div');
        list.id = 'file-list';

        images.forEach((image) => {
            const absoluteUrl = `${window.location.origin}${image.url}`;

            const fileItem = document.createElement('div');
            fileItem.className = 'file-list-item';
            fileItem.innerHTML = `
                <div class="file-col file-col-name">
                    <span class="file-icon">
                        <img src="/image-uploader/img/icon/Group.png" alt="file icon">
                    </span>
                    <span class="file-name">${image.filename}</span>
                    <span class="file-size">(${formatSize(image.size)})</span>
                </div>
                <div class="file-col file-col-url">
                    <a href="${absoluteUrl}" target="_blank" rel="noopener">${absoluteUrl}</a>
                </div>
                <div class="file-col file-col-delete">
                    <button class="delete-btn" data-filename="${image.filename}">
                        <img src="/image-uploader/img/icon/delete.png" alt="delete icon">
                    </button>
                </div>
            `;
            list.appendChild(fileItem);
        });

        container.appendChild(list);
        fileListWrapper.appendChild(container);

        renderPagination(data);
        attachDeleteListeners();
    };

    const attachDeleteListeners = () => {
        document.querySelectorAll('.delete-btn').forEach((button) => {
            button.addEventListener('click', async (event) => {
                const filename = event.currentTarget.dataset.filename;
                const ok = await deleteImage(filename);

                if (!ok) {
                    alert('Something went wrong.');
                    return;
                }

                const currentItems = document.querySelectorAll('.file-list-item').length;

                if (currentItems === 1 && currentPage > 1) {
                    currentPage -= 1;
                    goToPage(currentPage);
                    return;
                }

                await loadAndRenderImages();
            });
        });
    };

    const loadAndRenderImages = async () => {
        const data = await fetchImages(currentPage);

        if (data.page && Number(data.page) > 0) {
            currentPage = Number(data.page);
        }

        renderImages(data);
    };

    if (imagesButton) {
        imagesButton.classList.add('upload__tab--active');
    }

    if (uploadRedirectButton) {
        uploadRedirectButton.addEventListener('click', () => {
            window.location.href = '/upload';
        });
    }

    loadAndRenderImages();
});