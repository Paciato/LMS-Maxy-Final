import { useState, useRef } from 'react';
import { Plus, Trash2, Upload, Download, Search, X, Users, AlertCircle, CheckCircle, ClipboardList, Save, Loader2, FileSpreadsheet, Star } from 'lucide-react';
import { eventCertificateService } from '../../../services/eventCertificateService';
import { showToast } from '../../ui/Toast';
import { getGradeInfo, GRADE_THRESHOLDS } from '../../../utils/grading';
import * as XLSX from 'xlsx';

function GradeBadge({ score }) {
    const { letter, description } = getGradeInfo(score);
    if (!letter) return <span className="text-gray-300 text-xs">-</span>;
    const colors = {
        A: 'bg-emerald-100 text-emerald-800 border-emerald-200',
        B: 'bg-blue-100 text-blue-800 border-blue-200',
        C: 'bg-sky-100 text-sky-800 border-sky-200',
        D: 'bg-orange-100 text-orange-800 border-orange-200',
        E: 'bg-red-100 text-red-800 border-red-200',
    };
    return (
        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold border ${colors[letter] || 'bg-gray-100 text-gray-700 border-gray-200'}`}>
            {letter}
            <span className="font-normal opacity-75 text-[10px]">{description}</span>
        </span>
    );
}

export const ParticipantManager = ({ templateId, participants, onRefresh, loading, hasGrading, gradingItems }) => {
    const [searchQuery, setSearchQuery] = useState('');
    const [addModalOpen, setAddModalOpen] = useState(false);
    const [importPreview, setImportPreview] = useState(null);
    const [form, setForm] = useState({ name: '', email: '', organization: '' });
    const [submitting, setSubmitting] = useState(false);
    const [importing, setImporting] = useState(false);
    const fileInputRef = useRef(null);

    // Score modal state
    const [scoreModal, setScoreModal] = useState(null);
    const [scoreEntries, setScoreEntries] = useState([]);
    const [scoreLoading, setScoreLoading] = useState(false);
    const [scoreSaving, setScoreSaving] = useState(false);

    // Bulk score import state
    const [scoreImportPreview, setScoreImportPreview] = useState(null);
    const [scoreImporting, setScoreImporting] = useState(false);
    const scoreFileInputRef = useRef(null);

    const filtered = (participants || []).filter(p =>
        p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (p.email || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.certificate_number.toLowerCase().includes(searchQuery.toLowerCase())
    );

    // ── Participant CRUD ────────────────────────────────────────
    const handleAdd = async () => {
        if (!form.name.trim()) { showToast('Nama peserta wajib diisi', 'error'); return; }
        setSubmitting(true);
        try {
            await eventCertificateService.addParticipant(templateId, form);
            showToast('Peserta berhasil ditambahkan', 'success');
            setForm({ name: '', email: '', organization: '' });
            setAddModalOpen(false);
            onRefresh();
        } catch (err) {
            showToast(err?.response?.data?.message || 'Gagal menambahkan peserta', 'error');
        } finally {
            setSubmitting(false);
        }
    };

    const handleDelete = async (participantId, name) => {
        if (!confirm(`Hapus peserta "${name}"?`)) return;
        try {
            await eventCertificateService.deleteParticipant(templateId, participantId);
            showToast('Peserta dihapus', 'success');
            onRefresh();
        } catch {
            showToast('Gagal menghapus peserta', 'error');
        }
    };

    const handleDeleteAll = async () => {
        if (!confirm(`Hapus SEMUA ${participants.length} peserta? Tindakan ini tidak bisa diurungkan.`)) return;
        try {
            await eventCertificateService.deleteAllParticipants(templateId);
            showToast('Semua peserta dihapus', 'success');
            onRefresh();
        } catch {
            showToast('Gagal menghapus peserta', 'error');
        }
    };

    // ── Participant Excel Import ─────────────────────────────────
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
                    name: String(row['nama'] || row['name'] || row['Nama'] || row['Name'] || '').trim(),
                    email: String(row['email'] || row['Email'] || '').trim(),
                    organization: String(row['organisasi'] || row['organization'] || row['Organisasi'] || '').trim(),
                })).filter(p => p.name);
                if (parsed.length === 0) {
                    showToast('Tidak ada data valid. Pastikan ada kolom "nama".', 'error'); return;
                }
                setImportPreview(parsed);
            } catch {
                showToast('Gagal membaca file. Gunakan CSV atau Excel (.xlsx)', 'error');
            }
        };
        reader.readAsBinaryString(file);
        e.target.value = '';
    };

    const handleImportConfirm = async () => {
        if (!importPreview || importPreview.length === 0) return;
        setImporting(true);
        try {
            const result = await eventCertificateService.bulkAddParticipants(templateId, importPreview);
            showToast(result.message, 'success');
            setImportPreview(null);
            onRefresh();
        } catch (err) {
            showToast(err?.response?.data?.message || 'Gagal import peserta', 'error');
        } finally {
            setImporting(false);
        }
    };

    const downloadParticipantTemplate = () => {
        const ws = XLSX.utils.aoa_to_sheet([
            ['nama', 'email', 'organisasi'],
            ['Budi Santoso', 'budi@email.com', 'PT Maju Jaya'],
            ['Siti Rahayu', 'siti@email.com', 'Universitas Nusantara'],
        ]);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Peserta');
        XLSX.writeFile(wb, 'template_peserta.xlsx');
    };

    // ── Score Modal (individual) ─────────────────────────────────
    const openScoreModal = async (participant) => {
        setScoreModal(participant);
        setScoreLoading(true);
        try {
            const existing = await eventCertificateService.getParticipantScores(templateId, participant.id);
            const existingMap = {};
            existing.forEach(s => { existingMap[s.event_grading_item_id] = s; });
            const entries = (gradingItems || []).map(item => ({
                grading_item_id: item.id,
                competency: item.competency,
                hours: item.hours,
                score_numeric: existingMap[item.id]?.score || '',
                score: existingMap[item.id]?.score || '',
                score_description: existingMap[item.id]?.score_description || '',
            }));
            setScoreEntries(entries);
        } catch {
            showToast('Gagal memuat nilai peserta', 'error');
            setScoreModal(null);
        } finally {
            setScoreLoading(false);
        }
    };

    const updateScoreNumeric = (idx, numStr) => {
        const { letter, description } = getGradeInfo(numStr);
        setScoreEntries(prev => prev.map((e, i) => i === idx
            ? { ...e, score_numeric: numStr, score: numStr, score_description: description }
            : e
        ));
    };

    const saveScores = async () => {
        if (!scoreModal) return;
        setScoreSaving(true);
        try {
            const scores = scoreEntries.map(e => ({
                grading_item_id: e.grading_item_id,
                score: e.score_numeric !== '' ? String(e.score_numeric) : null,
                score_description: e.score_description || null,
            }));
            await eventCertificateService.saveParticipantScores(templateId, scoreModal.id, scores);
            showToast('Nilai berhasil disimpan', 'success');
            setScoreModal(null);
        } catch (err) {
            showToast(err?.response?.data?.message || 'Gagal menyimpan nilai', 'error');
        } finally {
            setScoreSaving(false);
        }
    };

    // ── Bulk Score Import (Excel) ────────────────────────────────
    const downloadScoreTemplate = () => {
        const items = gradingItems || [];
        const headers = ['nama', ...items.map(it => it.competency)];
        const sampleNames = (participants || []).slice(0, 3).map(p => p.name);
        const rows = sampleNames.length > 0
            ? sampleNames.map(n => [n, ...items.map(() => '')])
            : [['Nama Peserta', ...items.map(() => '')]];

        const wsData = [headers, ...rows];
        const ws = XLSX.utils.aoa_to_sheet(wsData);

        // Style header row bold
        const range = XLSX.utils.decode_range(ws['!ref']);
        for (let c = range.s.c; c <= range.e.c; c++) {
            const cell = ws[XLSX.utils.encode_cell({ r: 0, c })];
            if (cell) cell.s = { font: { bold: true } };
        }

        // Set column widths
        ws['!cols'] = [{ wch: 30 }, ...items.map(() => ({ wch: 18 }))];

        // Add grading scale info sheet
        const infoData = [
            ['Skala Nilai', '', ''],
            ['Nilai Angka', 'Nilai Huruf', 'Deskripsi'],
            ...GRADE_THRESHOLDS.map(t => [`${t.min} - ${t.max}`, t.letter, t.description]),
        ];
        const wsInfo = XLSX.utils.aoa_to_sheet(infoData);
        wsInfo['!cols'] = [{ wch: 18 }, { wch: 14 }, { wch: 20 }];

        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Nilai Peserta');
        XLSX.utils.book_append_sheet(wb, wsInfo, 'Skala Nilai');
        XLSX.writeFile(wb, 'template_nilai_peserta.xlsx');
    };

    const handleScoreFileChange = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (evt) => {
            try {
                const wb = XLSX.read(evt.target.result, { type: 'binary' });
                const ws = wb.Sheets[wb.SheetNames[0]];
                const data = XLSX.utils.sheet_to_json(ws, { defval: '' });

                if (data.length === 0) {
                    showToast('File kosong atau format tidak valid.', 'error'); return;
                }

                const items = gradingItems || [];
                const participantList = participants || [];
                const competencyNames = items.map(it => it.competency.toLowerCase().trim());

                // Build a map: participant name (lowercase) → participant object
                const participantMap = {};
                participantList.forEach(p => {
                    participantMap[p.name.toLowerCase().trim()] = p;
                });

                const preview = [];
                const unmatched = [];

                data.forEach(row => {
                    const namaRaw = String(
                        row['nama'] || row['name'] || row['Nama'] || row['Name'] || ''
                    ).trim();
                    if (!namaRaw) return;

                    const participant = participantMap[namaRaw.toLowerCase()];
                    if (!participant) {
                        unmatched.push(namaRaw);
                        return;
                    }

                    // Build scores for each competency column
                    const scores = [];
                    items.forEach(item => {
                        // Try to find matching column by competency name (flexible matching)
                        let rawVal = '';
                        const colKeys = Object.keys(row);
                        const matchedKey = colKeys.find(k =>
                            k.toLowerCase().trim() === item.competency.toLowerCase().trim()
                        );
                        if (matchedKey !== undefined) {
                            rawVal = String(row[matchedKey]).trim();
                        }

                        const numericVal = rawVal !== '' ? Number(rawVal) : '';
                        const { description } = getGradeInfo(numericVal);
                        const { letter } = getGradeInfo(numericVal);

                        scores.push({
                            grading_item_id: item.id,
                            competency: item.competency,
                            score_numeric: numericVal !== '' ? numericVal : '',
                            score: numericVal !== '' ? String(numericVal) : '',
                            score_description: description,
                            letter,
                        });
                    });

                    preview.push({ participant, scores, name: namaRaw });
                });

                if (preview.length === 0) {
                    showToast('Tidak ada peserta yang cocok. Pastikan nama peserta sesuai.', 'error'); return;
                }
                if (unmatched.length > 0) {
                    showToast(`${unmatched.length} nama tidak ditemukan: ${unmatched.slice(0, 3).join(', ')}${unmatched.length > 3 ? '...' : ''}`, 'error');
                }

                setScoreImportPreview(preview);
            } catch (err) {
                showToast('Gagal membaca file. Gunakan format CSV atau Excel (.xlsx)', 'error');
            }
        };
        reader.readAsBinaryString(file);
        e.target.value = '';
    };

    const handleScoreImportConfirm = async () => {
        if (!scoreImportPreview || scoreImportPreview.length === 0) return;
        setScoreImporting(true);
        let successCount = 0;
        let failCount = 0;
        try {
            for (const row of scoreImportPreview) {
                try {
                    const scores = row.scores.map(s => ({
                        grading_item_id: s.grading_item_id,
                        score: s.score || null,
                        score_description: s.score_description || null,
                    }));
                    await eventCertificateService.saveParticipantScores(templateId, row.participant.id, scores);
                    successCount++;
                } catch {
                    failCount++;
                }
            }
            showToast(`${successCount} nilai peserta berhasil disimpan${failCount > 0 ? `, ${failCount} gagal` : ''}.`, successCount > 0 ? 'success' : 'error');
            setScoreImportPreview(null);
        } finally {
            setScoreImporting(false);
        }
    };

    const showGradingCol = hasGrading && (gradingItems || []).length > 0;

    return (
        <div className="space-y-4">
            {/* Toolbar */}
            <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
                <div className="relative flex-1 max-w-sm">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                        type="text"
                        placeholder="Cari peserta..."
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-indigo-400"
                    />
                </div>
                <div className="flex gap-2 flex-wrap">
                    <button onClick={downloadParticipantTemplate} className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-gray-600 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
                        <Download className="w-3.5 h-3.5" /> Template Excel
                    </button>
                    <button onClick={() => fileInputRef.current?.click()} className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100 transition-colors">
                        <Upload className="w-3.5 h-3.5" /> Import Peserta
                    </button>
                    <input type="file" accept=".csv,.xlsx,.xls" ref={fileInputRef} onChange={handleFileChange} className="hidden" />
                    <button onClick={() => setAddModalOpen(true)} className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors">
                        <Plus className="w-3.5 h-3.5" /> Tambah Manual
                    </button>
                    {participants?.length > 0 && (
                        <button onClick={handleDeleteAll} className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-600 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 transition-colors">
                            <Trash2 className="w-3.5 h-3.5" /> Hapus Semua
                        </button>
                    )}
                </div>
            </div>

            {/* Bulk Score Import Toolbar (visible when grading is active) */}
            {showGradingCol && (
                <div className="bg-purple-50 border border-purple-200 rounded-xl p-4">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                        <div>
                            <p className="font-semibold text-purple-900 text-sm flex items-center gap-2">
                                <FileSpreadsheet className="w-4 h-4" /> Import Nilai dari Excel
                            </p>
                            <p className="text-xs text-purple-600 mt-0.5">
                                Download template nilai, isi nilai angka (0-100) per peserta, lalu import.
                                Nilai huruf dan deskripsi akan dihitung otomatis.
                            </p>
                        </div>
                        <div className="flex gap-2 shrink-0">
                            <button onClick={downloadScoreTemplate} className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-purple-700 bg-white border border-purple-300 rounded-lg hover:bg-purple-50 transition-colors">
                                <Download className="w-3.5 h-3.5" /> Template Nilai
                            </button>
                            <button onClick={() => scoreFileInputRef.current?.click()} className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-purple-600 rounded-lg hover:bg-purple-700 transition-colors">
                                <Upload className="w-3.5 h-3.5" /> Import Nilai
                            </button>
                            <input type="file" accept=".csv,.xlsx,.xls" ref={scoreFileInputRef} onChange={handleScoreFileChange} className="hidden" />
                        </div>
                    </div>

                    {/* Grading scale legend */}
                    <div className="flex flex-wrap gap-2 mt-3">
                        {GRADE_THRESHOLDS.map(t => (
                            <span key={t.letter} className="text-[11px] text-purple-700 bg-white border border-purple-200 rounded-md px-2 py-0.5">
                                <span className="font-bold">{t.letter}</span> ({t.min}–{t.max}): {t.description}
                            </span>
                        ))}
                    </div>
                </div>
            )}

            {/* Participant Import Preview */}
            {importPreview && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                    <div className="flex items-start gap-3 mb-3">
                        <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                        <div>
                            <p className="font-semibold text-amber-800 text-sm">{importPreview.length} peserta siap diimport</p>
                            <p className="text-xs text-amber-600">Periksa data berikut sebelum melanjutkan:</p>
                        </div>
                    </div>
                    <div className="max-h-40 overflow-y-auto rounded-lg border border-amber-200 bg-white text-xs mb-3">
                        <table className="w-full">
                            <thead className="bg-amber-50 sticky top-0">
                                <tr>
                                    <th className="text-left p-2 font-semibold text-amber-700">#</th>
                                    <th className="text-left p-2 font-semibold text-amber-700">Nama</th>
                                    <th className="text-left p-2 font-semibold text-amber-700">Email</th>
                                    <th className="text-left p-2 font-semibold text-amber-700">Organisasi</th>
                                </tr>
                            </thead>
                            <tbody>
                                {importPreview.map((p, i) => (
                                    <tr key={i} className="border-t border-amber-100">
                                        <td className="p-2 text-gray-400">{i + 1}</td>
                                        <td className="p-2 font-medium text-gray-800">{p.name}</td>
                                        <td className="p-2 text-gray-500">{p.email || '-'}</td>
                                        <td className="p-2 text-gray-500">{p.organization || '-'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <div className="flex gap-2">
                        <button onClick={handleImportConfirm} disabled={importing} className="flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-green-600 rounded-lg hover:bg-green-700 transition-colors disabled:opacity-60">
                            <CheckCircle className="w-4 h-4" /> {importing ? 'Mengimport...' : 'Konfirmasi Import'}
                        </button>
                        <button onClick={() => setImportPreview(null)} className="px-4 py-2 text-sm font-medium text-gray-600 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
                            Batal
                        </button>
                    </div>
                </div>
            )}

            {/* Score Import Preview */}
            {scoreImportPreview && (
                <div className="bg-purple-50 border border-purple-200 rounded-xl p-4">
                    <div className="flex items-start gap-3 mb-3">
                        <Star className="w-5 h-5 text-purple-600 shrink-0 mt-0.5" />
                        <div>
                            <p className="font-semibold text-purple-800 text-sm">{scoreImportPreview.length} peserta siap diimport nilainya</p>
                            <p className="text-xs text-purple-600">Periksa nilai berikut. Nilai huruf dan deskripsi dihitung otomatis dari nilai angka.</p>
                        </div>
                    </div>
                    <div className="max-h-64 overflow-auto rounded-lg border border-purple-200 bg-white text-xs mb-3">
                        <table className="w-full min-w-max">
                            <thead className="bg-purple-50 sticky top-0">
                                <tr>
                                    <th className="text-left p-2 font-semibold text-purple-700 sticky left-0 bg-purple-50">Nama</th>
                                    {(gradingItems || []).map(it => (
                                        <th key={it.id} className="text-center p-2 font-semibold text-purple-700 min-w-[100px]">{it.competency}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {scoreImportPreview.map((row, i) => (
                                    <tr key={i} className="border-t border-purple-100 hover:bg-purple-25">
                                        <td className="p-2 font-medium text-gray-900 sticky left-0 bg-white">{row.name}</td>
                                        {row.scores.map((s, j) => (
                                            <td key={j} className="p-2 text-center">
                                                {s.score_numeric !== '' ? (
                                                    <div className="flex flex-col items-center gap-0.5">
                                                        <span className="font-bold text-gray-900">{s.score_numeric}</span>
                                                        <GradeBadge score={s.score_numeric} />
                                                    </div>
                                                ) : <span className="text-gray-300">-</span>}
                                            </td>
                                        ))}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    <div className="flex gap-2">
                        <button onClick={handleScoreImportConfirm} disabled={scoreImporting} className="flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-purple-600 rounded-lg hover:bg-purple-700 transition-colors disabled:opacity-60">
                            {scoreImporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                            {scoreImporting ? 'Menyimpan...' : 'Konfirmasi Import Nilai'}
                        </button>
                        <button onClick={() => setScoreImportPreview(null)} className="px-4 py-2 text-sm font-medium text-gray-600 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
                            Batal
                        </button>
                    </div>
                </div>
            )}

            {/* Participants Table */}
            <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
                {loading ? (
                    <div className="p-8 text-center text-gray-400 text-sm">Memuat data peserta...</div>
                ) : filtered.length === 0 ? (
                    <div className="p-12 text-center">
                        <Users className="w-10 h-10 text-gray-300 mx-auto mb-3" />
                        <p className="text-gray-500 font-medium text-sm">
                            {searchQuery ? 'Tidak ada hasil pencarian' : 'Belum ada peserta'}
                        </p>
                        <p className="text-gray-400 text-xs mt-1">
                            {searchQuery ? 'Coba kata kunci lain' : 'Tambahkan peserta secara manual atau import dari file CSV/Excel'}
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="bg-gray-50 border-b border-gray-100">
                                    <th className="text-left px-4 py-3 font-semibold text-gray-600 text-xs">#</th>
                                    <th className="text-left px-4 py-3 font-semibold text-gray-600 text-xs">NAMA</th>
                                    <th className="text-left px-4 py-3 font-semibold text-gray-600 text-xs">EMAIL</th>
                                    <th className="text-left px-4 py-3 font-semibold text-gray-600 text-xs">ORGANISASI</th>
                                    <th className="text-left px-4 py-3 font-semibold text-gray-600 text-xs">NO. SERTIFIKAT</th>
                                    {showGradingCol && (
                                        <th className="text-left px-4 py-3 font-semibold text-purple-600 text-xs">NILAI</th>
                                    )}
                                    <th className="px-4 py-3"></th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {filtered.map((p, i) => (
                                    <tr key={p.id} className="hover:bg-gray-50 transition-colors">
                                        <td className="px-4 py-3 text-gray-400 text-xs">{i + 1}</td>
                                        <td className="px-4 py-3 font-medium text-gray-900">{p.name}</td>
                                        <td className="px-4 py-3 text-gray-500 text-xs">{p.email || '-'}</td>
                                        <td className="px-4 py-3 text-gray-500 text-xs">{p.organization || '-'}</td>
                                        <td className="px-4 py-3">
                                            <span className="font-mono text-xs bg-gray-100 px-2 py-0.5 rounded">{p.certificate_number}</span>
                                        </td>
                                        {showGradingCol && (
                                            <td className="px-4 py-3">
                                                <button
                                                    onClick={() => openScoreModal(p)}
                                                    className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-purple-700 bg-purple-50 border border-purple-200 rounded-lg hover:bg-purple-100 transition-colors"
                                                >
                                                    <ClipboardList className="w-3 h-3" /> Input Nilai
                                                </button>
                                            </td>
                                        )}
                                        <td className="px-4 py-3 text-right">
                                            <button onClick={() => handleDelete(p.id, p.name)} className="p-1.5 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            <p className="text-xs text-gray-400">{(participants || []).length} peserta terdaftar</p>

            {/* Add Manual Modal */}
            {addModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="font-bold text-gray-900">Tambah Peserta</h3>
                            <button onClick={() => setAddModalOpen(false)} className="p-1 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <div className="space-y-3">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Nama <span className="text-red-500">*</span></label>
                                <input type="text" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="Nama lengkap peserta" className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-indigo-400" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                                <input type="email" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} placeholder="email@example.com" className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-indigo-400" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Organisasi</label>
                                <input type="text" value={form.organization} onChange={e => setForm(p => ({ ...p, organization: e.target.value }))} placeholder="Nama instansi/perusahaan" className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-indigo-400" />
                            </div>
                        </div>
                        <div className="flex gap-2 mt-5">
                            <button onClick={handleAdd} disabled={submitting} className="flex-1 py-2 text-sm font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-60">
                                {submitting ? 'Menyimpan...' : 'Tambah Peserta'}
                            </button>
                            <button onClick={() => setAddModalOpen(false)} className="px-4 py-2 text-sm font-medium text-gray-600 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
                                Batal
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Score Entry Modal */}
            {scoreModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl flex flex-col max-h-[90vh]">
                        {/* Header */}
                        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 shrink-0">
                            <div>
                                <h3 className="font-bold text-gray-900">Input Nilai Capaian</h3>
                                <p className="text-xs text-gray-500 mt-0.5">
                                    {scoreModal.name} &nbsp;·&nbsp; <span className="font-mono">{scoreModal.certificate_number}</span>
                                </p>
                            </div>
                            <button onClick={() => setScoreModal(null)} className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Grading scale legend */}
                        <div className="px-6 pt-3 pb-0 shrink-0">
                            <div className="flex flex-wrap gap-1.5">
                                {GRADE_THRESHOLDS.map(t => (
                                    <span key={t.letter} className="text-[10px] text-gray-500 bg-gray-50 border border-gray-200 rounded px-1.5 py-0.5">
                                        <b>{t.letter}</b> {t.min}–{t.max}: {t.description}
                                    </span>
                                ))}
                            </div>
                        </div>

                        {/* Body */}
                        <div className="overflow-y-auto flex-1 px-6 py-4">
                            {scoreLoading ? (
                                <div className="flex items-center justify-center py-12 gap-3 text-gray-400">
                                    <Loader2 className="w-5 h-5 animate-spin" />
                                    <span className="text-sm">Memuat data nilai...</span>
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    {scoreEntries.map((entry, idx) => {
                                        const { letter, description } = getGradeInfo(entry.score_numeric);
                                        return (
                                            <div key={entry.grading_item_id} className="bg-gray-50 rounded-xl p-4 border border-gray-100">
                                                <div className="flex items-center gap-2 mb-3">
                                                    <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-purple-100 text-purple-700 text-xs font-bold shrink-0">{idx + 1}</span>
                                                    <span className="font-semibold text-gray-900 text-sm flex-1">{entry.competency}</span>
                                                    {entry.hours != null && entry.hours !== '' && (
                                                        <span className="text-xs text-gray-400 shrink-0">{entry.hours} jam</span>
                                                    )}
                                                </div>
                                                <div className="flex items-center gap-3">
                                                    <div className="flex-1">
                                                        <label className="block text-xs font-medium text-gray-600 mb-1">Nilai Capaian (0-100)</label>
                                                        <input
                                                            type="number"
                                                            min="0"
                                                            max="100"
                                                            value={entry.score_numeric}
                                                            onChange={e => updateScoreNumeric(idx, e.target.value)}
                                                            placeholder="0 – 100"
                                                            className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-purple-400 bg-white font-mono"
                                                        />
                                                    </div>
                                                    <div className="shrink-0 min-w-[120px] flex flex-col items-center gap-1 pt-4">
                                                        {letter ? (
                                                            <>
                                                                <span className="text-3xl font-black text-purple-700">{letter}</span>
                                                                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${description === 'Sangat Kompeten' ? 'bg-emerald-100 text-emerald-700' : description === 'Kompeten' ? 'bg-blue-100 text-blue-700' : 'bg-red-100 text-red-700'}`}>
                                                                    {description}
                                                                </span>
                                                            </>
                                                        ) : (
                                                            <span className="text-sm text-gray-300">—</span>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {/* Footer */}
                        <div className="flex gap-3 px-6 py-4 border-t border-gray-100 shrink-0">
                            <button
                                onClick={saveScores}
                                disabled={scoreSaving || scoreLoading}
                                className="flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-purple-600 rounded-xl hover:bg-purple-700 transition-colors disabled:opacity-60"
                            >
                                {scoreSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                                {scoreSaving ? 'Menyimpan...' : 'Simpan Nilai'}
                            </button>
                            <button onClick={() => setScoreModal(null)} className="px-5 py-2.5 text-sm font-medium text-gray-600 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors">
                                Tutup
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
