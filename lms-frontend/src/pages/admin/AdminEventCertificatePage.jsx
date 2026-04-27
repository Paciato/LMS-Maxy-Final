import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Award, Trash2, Edit3, Users, Calendar, Search, FileText, ChevronRight, Loader, ClipboardList } from 'lucide-react';
import { AdminNavbar } from '../../components/layout/AdminNavbar';
import { AdminSidebar } from '../../components/admin/ui/AdminSidebar';
import { useCurrentUserQuery } from '../../hooks/queries/useUser';
import { eventCertificateService } from '../../services/eventCertificateService';
import { showToast } from '../../components/ui/Toast';
import ConfirmModal from '../../components/ui/ConfirmModal';

export const AdminEventCertificatePage = () => {
    const navigate = useNavigate();
    const { data: user } = useCurrentUserQuery();
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [templates, setTemplates] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [confirmModal, setConfirmModal] = useState({ isOpen: false, id: null, name: '' });

    const loadTemplates = async () => {
        setLoading(true);
        try {
            const data = await eventCertificateService.getTemplates();
            setTemplates(data);
        } catch {
            showToast('Gagal memuat daftar template', 'error');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { loadTemplates(); }, []);

    const filtered = templates.filter(t =>
        t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (t.event_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (t.organization || '').toLowerCase().includes(searchQuery.toLowerCase())
    );

    const handleDelete = async () => {
        try {
            await eventCertificateService.deleteTemplate(confirmModal.id);
            showToast('Template berhasil dihapus', 'success');
            setConfirmModal({ isOpen: false, id: null, name: '' });
            loadTemplates();
        } catch {
            showToast('Gagal menghapus template', 'error');
        }
    };

    const formatDate = (dateStr) => {
        if (!dateStr) return '-';
        return new Date(dateStr).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
    };

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col">
            <AdminNavbar
                user={user}
                onNavigate={p => navigate(p)}
                onToggleSidebar={() => setIsSidebarOpen(v => !v)}
            />
            <AdminSidebar
                isOpen={isSidebarOpen}
                onClose={() => setIsSidebarOpen(false)}
                activeTab="event-certs"
                onlyMobile={true}
            />

            <div className="flex-1 max-w-screen-xl mx-auto w-full px-4 md:px-6 py-6">
                {/* Page Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                    <div>
                        <div className="flex items-center gap-3 mb-1">
                            <div className="w-9 h-9 bg-indigo-600 rounded-xl flex items-center justify-center shadow-sm">
                                <Award className="w-5 h-5 text-white" />
                            </div>
                            <h1 className="text-2xl font-black text-gray-900">Sertifikat Generator</h1>
                        </div>
                        <p className="text-sm text-gray-500 ml-12">Buat dan kelola template sertifikat untuk event atau kegiatan</p>
                    </div>
                    <button
                        onClick={() => navigate('/admin/event-certificates/new')}
                        className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 text-white rounded-xl font-semibold text-sm hover:bg-indigo-700 transition-colors shadow-sm shrink-0"
                    >
                        <Plus className="w-4 h-4" /> Buat Template Baru
                    </button>
                </div>

                {/* Search */}
                <div className="relative mb-4 max-w-sm">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                        type="text"
                        placeholder="Cari template..."
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:border-indigo-400 bg-white"
                    />
                </div>

                {/* Stats Row */}
                {!loading && templates.length > 0 && (
                    <div className="grid grid-cols-3 gap-4 mb-6">
                        <div className="bg-white border border-gray-200 rounded-xl p-4">
                            <p className="text-2xl font-black text-indigo-600">{templates.length}</p>
                            <p className="text-xs text-gray-500 font-medium mt-0.5">Total Template</p>
                        </div>
                        <div className="bg-white border border-gray-200 rounded-xl p-4">
                            <p className="text-2xl font-black text-green-600">
                                {templates.reduce((sum, t) => sum + (t.participants_count || 0), 0)}
                            </p>
                            <p className="text-xs text-gray-500 font-medium mt-0.5">Total Peserta</p>
                        </div>
                        <div className="bg-white border border-gray-200 rounded-xl p-4">
                            <p className="text-2xl font-black text-purple-600">
                                {templates.filter(t => (t.participants_count || 0) > 0).length}
                            </p>
                            <p className="text-xs text-gray-500 font-medium mt-0.5">Template Aktif</p>
                        </div>
                    </div>
                )}

                {/* Content */}
                {loading ? (
                    <div className="flex items-center justify-center py-24">
                        <div className="text-center">
                            <Loader className="w-8 h-8 animate-spin text-indigo-500 mx-auto mb-3" />
                            <p className="text-sm text-gray-400">Memuat template...</p>
                        </div>
                    </div>
                ) : filtered.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-24 text-center">
                        <div className="w-20 h-20 bg-indigo-50 rounded-2xl flex items-center justify-center mb-4 mx-auto">
                            <FileText className="w-10 h-10 text-indigo-300" />
                        </div>
                        <h3 className="font-bold text-gray-700 text-lg mb-2">
                            {searchQuery ? 'Tidak ada hasil' : 'Belum ada template'}
                        </h3>
                        <p className="text-sm text-gray-400 max-w-sm mb-6">
                            {searchQuery
                                ? 'Coba gunakan kata kunci yang berbeda'
                                : 'Mulai dengan membuat template sertifikat pertama Anda. Template dapat digunakan untuk berbagai event atau kegiatan.'
                            }
                        </p>
                        {!searchQuery && (
                            <button
                                onClick={() => navigate('/admin/event-certificates/new')}
                                className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 text-white rounded-xl font-semibold text-sm hover:bg-indigo-700 transition-colors"
                            >
                                <Plus className="w-4 h-4" /> Buat Template Pertama
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {filtered.map(template => (
                            <div
                                key={template.id}
                                className="bg-white border border-gray-200 rounded-2xl overflow-hidden hover:shadow-md hover:border-indigo-200 transition-all group cursor-pointer"
                                onClick={() => navigate(`/admin/event-certificates/${template.id}`)}
                            >
                                {/* Card Top - Preview Area */}
                                <div
                                    className="h-36 relative flex items-center justify-center"
                                    style={{ backgroundColor: template.background_color || '#f3f4f6' }}
                                >
                                    {template.background_url ? (
                                        <img
                                            src={template.background_url}
                                            alt={template.name}
                                            className="w-full h-full object-cover"
                                        />
                                    ) : (
                                        <div className="text-center px-4">
                                            <Award className="w-8 h-8 text-indigo-300 mx-auto mb-2" />
                                            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                                                {template.event_name || template.name}
                                            </p>
                                        </div>
                                    )}
                                    {/* Overlay actions */}
                                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
                                        <div className="flex gap-2">
                                            <span className="px-3 py-1.5 bg-white text-indigo-700 rounded-lg text-xs font-semibold shadow-sm flex items-center gap-1">
                                                <Edit3 className="w-3 h-3" /> Edit
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                {/* Card Body */}
                                <div className="p-4">
                                    <div className="flex items-start justify-between gap-2 mb-2">
                                        <div className="flex-1 min-w-0">
                                            <h3 className="font-bold text-gray-900 text-sm leading-tight truncate">
                                                {template.name}
                                            </h3>
                                            {template.event_name && template.event_name !== template.name && (
                                                <p className="text-xs text-indigo-600 font-medium mt-0.5 truncate">{template.event_name}</p>
                                            )}
                                        </div>
                                        <span className="shrink-0 px-2 py-0.5 text-xs font-mono bg-gray-100 text-gray-500 rounded max-w-[140px] truncate" title={template.cert_number_prefix || '{{nomor_sertifikat}}'}>
                                            {template.cert_number_prefix || '{{nomor_sertifikat}}'}
                                        </span>
                                    </div>

                                    {template.organization && (
                                        <p className="text-xs text-gray-400 mb-3 truncate">{template.organization}</p>
                                    )}

                                    <div className="flex flex-wrap items-center gap-2 text-xs text-gray-400 mb-3">
                                        <span className="flex items-center gap-1">
                                            <Users className="w-3.5 h-3.5" />
                                            {template.participants_count || 0} peserta
                                        </span>
                                        <span className="flex items-center gap-1">
                                            <Calendar className="w-3.5 h-3.5" />
                                            {formatDate(template.created_at)}
                                        </span>
                                        {template.is_grading_enabled && (
                                            <span className="flex items-center gap-1 px-1.5 py-0.5 bg-purple-50 text-purple-600 rounded-md font-medium border border-purple-100">
                                                <ClipboardList className="w-3 h-3" /> Penilaian
                                            </span>
                                        )}
                                    </div>

                                    <div className="flex gap-2 pt-3 border-t border-gray-100">
                                        <button
                                            onClick={e => { e.stopPropagation(); navigate(`/admin/event-certificates/${template.id}`); }}
                                            className="flex-1 flex items-center justify-center gap-1 py-1.5 text-xs font-semibold text-indigo-600 bg-indigo-50 rounded-lg hover:bg-indigo-100 transition-colors"
                                        >
                                            <Edit3 className="w-3.5 h-3.5" /> Kelola
                                        </button>
                                        <button
                                            onClick={e => {
                                                e.stopPropagation();
                                                setConfirmModal({ isOpen: true, id: template.id, name: template.name });
                                            }}
                                            className="p-1.5 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))}

                        {/* Add New Card */}
                        <button
                            onClick={() => navigate('/admin/event-certificates/new')}
                            className="border-2 border-dashed border-gray-200 rounded-2xl min-h-[200px] flex flex-col items-center justify-center gap-3 hover:border-indigo-300 hover:bg-indigo-50/50 transition-all group text-gray-300 hover:text-indigo-400"
                        >
                            <Plus className="w-8 h-8" />
                            <span className="text-sm font-semibold">Buat Template Baru</span>
                        </button>
                    </div>
                )}
            </div>

            <ConfirmModal
                isOpen={confirmModal.isOpen}
                onClose={() => setConfirmModal({ isOpen: false, id: null, name: '' })}
                onConfirm={handleDelete}
                title="Hapus Template"
                message={`Apakah Anda yakin ingin menghapus template "${confirmModal.name}"? Semua data peserta yang terkait juga akan dihapus permanen.`}
                variant="danger"
                confirmLabel="Ya, Hapus"
                cancelLabel="Batal"
            />
        </div>
    );
};
