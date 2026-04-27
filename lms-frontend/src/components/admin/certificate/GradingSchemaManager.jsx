import { useState, useRef } from 'react';
import {
    Plus, Trash2, Upload, Download, Search, X,
    ClipboardList, AlertCircle, CheckCircle, Edit2, Save
} from 'lucide-react';
import { eventCertificateService } from '../../../services/eventCertificateService';
import { showToast } from '../../ui/Toast';
import * as XLSX from 'xlsx';

const EMPTY_ITEM = { competency: '', competency_definition: '', hours: '' };

export const GradingSchemaManager = ({ templateId, gradingItems, onRefresh, loading }) => {
    const [searchQuery, setSearchQuery] = useState('');
    const [addModalOpen, setAddModalOpen] = useState(false);
    const [editModalItem, setEditModalItem] = useState(null);
    const [importPreview, setImportPreview] = useState(null);
    const [form, setForm] = useState(EMPTY_ITEM);
    const [editForm, setEditForm] = useState(EMPTY_ITEM);
    const [submitting, setSubmitting] = useState(false);
    const [importing, setImporting] = useState(false);
    const fileInputRef = useRef(null);

    const items = gradingItems || [];
    const filtered = items.filter(item =>
        item.competency.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (item.competency_definition || '').toLowerCase().includes(searchQuery.toLowerCase())
    );

    const handleAdd = async () => {
        if (!form.competency.trim()) { showToast('Nama kompetensi wajib diisi', 'error'); return; }
        setSubmitting(true);
        try {
            await eventCertificateService.addGradingItem(templateId, {
                ...form,
                hours: form.hours !== '' ? parseInt(form.hours) : null,
            });
            showToast('Kompetensi berhasil ditambahkan', 'success');
            setForm(EMPTY_ITEM);
            setAddModalOpen(false);
            onRefresh();
        } catch (err) {
            showToast(err?.response?.data?.message || 'Gagal menambahkan kompetensi', 'error');
        } finally {
            setSubmitting(false);
        }
    };

    const handleOpenEdit = (item) => {
        setEditForm({
            competency: item.competency || '',
            competency_definition: item.competency_definition || '',
            hours: item.hours != null ? String(item.hours) : '',
        });
        setEditModalItem(item);
    };

    const handleSaveEdit = async () => {
        if (!editForm.competency.trim()) { showToast('Nama kompetensi wajib diisi', 'error'); return; }
        setSubmitting(true);
        try {
            await eventCertificateService.updateGradingItem(templateId, editModalItem.id, {
                ...editForm,
                hours: editForm.hours !== '' ? parseInt(editForm.hours) : null,
            });
            showToast('Kompetensi berhasil diperbarui', 'success');
            setEditModalItem(null);
            onRefresh();
        } catch (err) {
            showToast(err?.response?.data?.message || 'Gagal memperbarui kompetensi', 'error');
        } finally {
            setSubmitting(false);
        }
    };

    const handleDelete = async (itemId, name) => {
        if (!confirm(`Hapus kompetensi "${name}"?`)) return;
        try {
            await eventCertificateService.deleteGradingItem(templateId, itemId);
            showToast('Kompetensi dihapus', 'success');
            onRefresh();
        } catch {
            showToast('Gagal menghapus kompetensi', 'error');
        }
    };

    const handleDeleteAll = async () => {
        if (!confirm(`Hapus SEMUA ${items.length} item skema penilaian? Tindakan ini tidak bisa diurungkan.`)) return;
        try {
            await eventCertificateService.deleteAllGradingItems(templateId);
            showToast('Semua item dihapus', 'success');
            onRefresh();
        } catch {
            showToast('Gagal menghapus semua item', 'error');
        }
    };

    const handleFileChange = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (evt) => {
            try {
                const wb = XLSX.read(evt.target.result, { type: 'binary' });
                const ws = wb.Sheets[wb.SheetNames[0]];
                const data = XLSX.utils.sheet_to_json(ws, { defval: '' });

                const parsed = data.map(row => ({
                    competency: String(
                        row['kompetensi'] || row['competency'] || row['Kompetensi'] || row['Competency'] || ''
                    ).trim(),
                    competency_definition: String(
                        row['definisi_kompetensi'] || row['definisi kompetensi'] || row['competency_definition'] ||
                        row['Definisi Kompetensi'] || row['Definisi_Kompetensi'] || row['definisi'] || row['Definisi'] || ''
                    ).trim(),
                    hours: String(
                        row['jam'] || row['hours'] || row['Jam'] || row['Hours'] || ''
                    ).trim(),
                })).filter(item => item.competency);

                if (parsed.length === 0) {
                    showToast('Tidak ada data valid. Pastikan ada kolom "kompetensi".', 'error');
                    return;
                }
                setImportPreview(parsed);
            } catch {
                showToast('Gagal membaca file. Gunakan format CSV atau Excel (.xlsx)', 'error');
            }
        };
        reader.readAsBinaryString(file);
        e.target.value = '';
    };

    const handleImportConfirm = async () => {
        if (!importPreview || importPreview.length === 0) return;
        setImporting(true);
        try {
            const normalized = importPreview.map(item => ({
                ...item,
                hours: item.hours !== '' && item.hours != null ? parseInt(item.hours) : null,
            }));
            await eventCertificateService.bulkAddGradingItems(templateId, normalized);
            showToast(`${importPreview.length} item skema penilaian berhasil diimport`, 'success');
            setImportPreview(null);
            onRefresh();
        } catch (err) {
            showToast(err?.response?.data?.message || 'Gagal import skema penilaian', 'error');
        } finally {
            setImporting(false);
        }
    };

    const downloadTemplate = () => {
        const ws = XLSX.utils.aoa_to_sheet([
            ['kompetensi', 'definisi_kompetensi', 'jam'],
            ['Pemrograman Web', 'Kemampuan membuat aplikasi web', '30'],
            ['UI/UX Design', 'Kemampuan merancang antarmuka pengguna', '20'],
        ]);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Skema Penilaian');
        XLSX.writeFile(wb, 'template_skema_penilaian.xlsx');
    };

    const ItemForm = ({ values, onChange, onSubmit, onCancel, submitLabel = 'Simpan', isSubmitting }) => (
        <div className="space-y-3">
            <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1">
                    Nama Kompetensi <span className="text-red-500">*</span>
                </label>
                <input
                    type="text"
                    value={values.competency}
                    onChange={e => onChange(p => ({ ...p, competency: e.target.value }))}
                    placeholder="Contoh: Pemrograman Web"
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-indigo-400"
                />
            </div>
            <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1">Definisi Kompetensi</label>
                <textarea
                    value={values.competency_definition}
                    onChange={e => onChange(p => ({ ...p, competency_definition: e.target.value }))}
                    placeholder="Deskripsi singkat tentang kompetensi ini"
                    rows={2}
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-indigo-400 resize-none"
                />
            </div>
            <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1">Jam</label>
                <input
                    type="number"
                    min="0"
                    value={values.hours}
                    onChange={e => onChange(p => ({ ...p, hours: e.target.value }))}
                    placeholder="0"
                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-indigo-400"
                />
            </div>
            <div className="flex gap-2 pt-2">
                <button
                    onClick={onSubmit}
                    disabled={isSubmitting}
                    className="flex-1 py-2 text-sm font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-60"
                >
                    {isSubmitting ? 'Menyimpan...' : submitLabel}
                </button>
                <button
                    onClick={onCancel}
                    className="px-4 py-2 text-sm font-medium text-gray-600 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                >
                    Batal
                </button>
            </div>
        </div>
    );

    return (
        <div className="space-y-4">
            {/* Actions Bar */}
            <div className="flex flex-wrap items-center gap-2">
                <button
                    onClick={() => setAddModalOpen(true)}
                    className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors"
                >
                    <Plus className="w-3.5 h-3.5" /> Tambah Kompetensi
                </button>
                <label className="cursor-pointer flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100 transition-colors">
                    <Upload className="w-3.5 h-3.5" /> Import Excel
                    <input
                        type="file"
                        accept=".csv,.xlsx,.xls"
                        ref={fileInputRef}
                        onChange={handleFileChange}
                        className="hidden"
                    />
                </label>
                <button
                    onClick={downloadTemplate}
                    className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-gray-600 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                >
                    <Download className="w-3.5 h-3.5" /> Unduh Template
                </button>
                {items.length > 0 && (
                    <button
                        onClick={handleDeleteAll}
                        className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-red-600 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 transition-colors ml-auto"
                    >
                        <Trash2 className="w-3.5 h-3.5" /> Hapus Semua
                    </button>
                )}
            </div>

            {/* Import info box */}
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-3">
                <p className="text-xs font-semibold text-blue-700 mb-1">Format Kolom Excel:</p>
                <div className="flex flex-wrap gap-1">
                    {['kompetensi*', 'definisi_kompetensi', 'jam'].map(col => (
                        <code key={col} className="bg-white border border-blue-200 px-1.5 py-0.5 rounded text-xs text-blue-700 font-mono">
                            {col}
                        </code>
                    ))}
                </div>
                <p className="text-xs text-blue-500 mt-1">* wajib diisi. Import akan menggantikan seluruh skema penilaian yang ada.</p>
            </div>

            {/* Import Preview */}
            {importPreview && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                    <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                            <AlertCircle className="w-4 h-4 text-amber-600" />
                            <p className="font-semibold text-amber-800 text-sm">{importPreview.length} kompetensi siap diimport</p>
                        </div>
                        <button onClick={() => setImportPreview(null)} className="p-1 text-amber-500 hover:text-amber-700 rounded">
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                    <p className="text-xs text-amber-700 mb-3">Import ini akan <strong>menggantikan</strong> seluruh skema penilaian yang ada.</p>
                    <div className="max-h-48 overflow-y-auto space-y-1 mb-3">
                        {importPreview.map((item, i) => (
                            <div key={i} className="bg-white border border-amber-100 rounded-lg px-3 py-2 text-xs">
                                <span className="font-semibold text-gray-800">{item.competency}</span>
                                {item.hours && <span className="text-gray-400 ml-2">• {item.hours} jam</span>}
                                {item.competency_definition && (
                                    <div className="text-gray-500 mt-0.5 truncate">{item.competency_definition}</div>
                                )}
                            </div>
                        ))}
                    </div>
                    <div className="flex gap-2">
                        <button
                            onClick={handleImportConfirm}
                            disabled={importing}
                            className="flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-green-600 rounded-lg hover:bg-green-700 transition-colors disabled:opacity-60"
                        >
                            <CheckCircle className="w-4 h-4" /> {importing ? 'Mengimport...' : 'Konfirmasi Import'}
                        </button>
                        <button
                            onClick={() => setImportPreview(null)}
                            className="px-4 py-2 text-sm font-medium text-gray-600 bg-white border border-gray-200 rounded-lg hover:bg-gray-50"
                        >
                            Batal
                        </button>
                    </div>
                </div>
            )}

            {/* Search */}
            {items.length > 5 && (
                <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                        type="text"
                        placeholder="Cari kompetensi..."
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:border-indigo-400 bg-white"
                    />
                </div>
            )}

            {/* Items List */}
            {loading ? (
                <div className="text-center py-10 text-gray-400 text-sm">Memuat skema penilaian...</div>
            ) : filtered.length === 0 ? (
                <div className="text-center py-12 text-gray-400">
                    <ClipboardList className="w-10 h-10 mx-auto mb-2 text-gray-200" />
                    <p className="text-sm font-medium">
                        {searchQuery ? 'Tidak ada hasil' : 'Belum ada skema penilaian'}
                    </p>
                    <p className="text-xs mt-1">
                        {searchQuery
                            ? 'Coba kata kunci lain'
                            : 'Tambahkan kompetensi secara manual atau import dari file Excel'
                        }
                    </p>
                </div>
            ) : (
                <div className="overflow-hidden rounded-xl border border-gray-200">
                    <table className="w-full text-xs">
                        <thead>
                            <tr className="bg-gray-50 border-b border-gray-200">
                                <th className="text-left px-3 py-2.5 font-semibold text-gray-500">No</th>
                                <th className="text-left px-3 py-2.5 font-semibold text-gray-500">Kompetensi</th>
                                <th className="text-left px-3 py-2.5 font-semibold text-gray-500 hidden sm:table-cell">Definisi</th>
                                <th className="text-center px-3 py-2.5 font-semibold text-gray-500">Jam</th>
                                <th className="px-3 py-2.5"></th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {filtered.map((item, idx) => (
                                <tr key={item.id} className="hover:bg-gray-50 transition-colors">
                                    <td className="px-3 py-2.5 text-gray-400">{idx + 1}</td>
                                    <td className="px-3 py-2.5 font-medium text-gray-800 max-w-[160px]">
                                        <div className="truncate">{item.competency}</div>
                                    </td>
                                    <td className="px-3 py-2.5 text-gray-500 hidden sm:table-cell max-w-[200px]">
                                        <div className="truncate">{item.competency_definition || '-'}</div>
                                    </td>
                                    <td className="px-3 py-2.5 text-center text-gray-600">
                                        {item.hours != null ? item.hours : '-'}
                                    </td>
                                    <td className="px-3 py-2.5">
                                        <div className="flex items-center gap-1 justify-end">
                                            <button
                                                onClick={() => handleOpenEdit(item)}
                                                className="p-1 text-gray-300 hover:text-indigo-500 hover:bg-indigo-50 rounded-lg transition-colors"
                                                title="Edit"
                                            >
                                                <Edit2 className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                                onClick={() => handleDelete(item.id, item.competency)}
                                                className="p-1 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                                                title="Hapus"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    <div className="px-3 py-2 border-t border-gray-100 bg-gray-50 text-xs text-gray-400">
                        {filtered.length} kompetensi
                        {filtered.length !== items.length && ` (dari ${items.length})`}
                        {items.reduce((s, i) => s + (i.hours || 0), 0) > 0 && (
                            <span className="ml-2">• Total: {items.reduce((s, i) => s + (i.hours || 0), 0)} jam</span>
                        )}
                    </div>
                </div>
            )}

            {/* Add Modal */}
            {addModalOpen && (
                <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg p-6">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="font-bold text-gray-900 text-base">Tambah Kompetensi</h3>
                            <button onClick={() => setAddModalOpen(false)} className="p-1 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <ItemForm
                            values={form}
                            onChange={setForm}
                            onSubmit={handleAdd}
                            onCancel={() => setAddModalOpen(false)}
                            submitLabel="Tambah Kompetensi"
                            isSubmitting={submitting}
                        />
                    </div>
                </div>
            )}

            {/* Edit Modal */}
            {editModalItem && (
                <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg p-6">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="font-bold text-gray-900 text-base">Edit Kompetensi</h3>
                            <button onClick={() => setEditModalItem(null)} className="p-1 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <ItemForm
                            values={editForm}
                            onChange={setEditForm}
                            onSubmit={handleSaveEdit}
                            onCancel={() => setEditModalItem(null)}
                            submitLabel="Simpan Perubahan"
                            isSubmitting={submitting}
                        />
                    </div>
                </div>
            )}
        </div>
    );
};
