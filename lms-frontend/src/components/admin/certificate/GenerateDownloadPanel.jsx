import { useState, useRef, useEffect } from 'react';
import { Download, FileText, Eye, Printer, ChevronLeft, ChevronRight, AlertCircle, CheckCircle2, Calendar } from 'lucide-react';
import { CertificatePrintView } from './CertificatePrintView';
import { eventCertificateService } from '../../../services/eventCertificateService';
import { getGradeInfo } from '../../../utils/grading';

const CANVAS_W = 960;
const CANVAS_H = 540;

const PAGE_W_MM = (CANVAS_W / 96) * 25.4;
const PAGE_H_MM = (CANVAS_H / 96) * 25.4;

function todayInputValue() {
    const d = new Date();
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
}

function formatDateId(dateStr) {
    if (!dateStr) return new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
    return new Date(dateStr + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}

function resolveContentForPrint(type, content, participant, template, overrideDate) {
    const dateStr = overrideDate
        ? formatDateId(overrideDate)
        : participant.issued_at
            ? new Date(participant.issued_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
            : new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
    if (type === 'participant_name') return participant.name || '';
    if (type === 'certificate_number') return participant.certificate_number || '';
    if (type === 'date') return dateStr;
    if (type === 'event_title') return template.event_name || template.name || '';
    if (type === 'organization') return participant.organization || template.organization || '';
    return content || '';
}

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function toAbsoluteUrl(url) {
    if (!url) return '';
    if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:') || url.startsWith('blob:')) {
        return url;
    }
    return window.location.origin + (url.startsWith('/') ? url : '/' + url);
}

async function fetchAsDataUrl(url) {
    if (!url) return '';
    if (url.startsWith('data:')) return url;
    const abs = toAbsoluteUrl(url);
    try {
        const resp = await fetch(abs);
        if (!resp.ok) return abs;
        const blob = await resp.blob();
        return await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => resolve(abs);
            reader.readAsDataURL(blob);
        });
    } catch {
        return abs;
    }
}

async function resolveTemplateForPrint(template) {
    const bgDataUrl = template.background_url
        ? await fetchAsDataUrl(template.background_url)
        : '';
    const resolvedElements = await Promise.all(
        (template.elements || []).map(async (el) => {
            if (el.isImage && el.content) {
                return { ...el, content: await fetchAsDataUrl(el.content) };
            }
            if (el.isSignature && el.signatureImg) {
                return { ...el, signatureImg: await fetchAsDataUrl(el.signatureImg) };
            }
            return el;
        })
    );
    return { ...template, background_url: bgDataUrl, elements: resolvedElements };
}

function buildElementHTML(el, participant, template, overrideDate) {
    const content = resolveContentForPrint(el.type, el.content, participant, template, overrideDate);

    if (el.isDivider) {
        return `<div style="position:absolute;left:${el.x}%;top:${el.y}%;width:${el.w || 60}%;transform:translate(-50%,-50%)">
            <div style="height:${el.h || 3}px;background-color:${el.color || '#d1d5db'}"></div>
        </div>`;
    }

    if (el.isImage) {
        if (!el.content) return '';
        return `<div style="position:absolute;left:${el.x}%;top:${el.y}%;width:${el.logoWidthPct || 15}%;transform:translate(-50%,-50%)">
            <img src="${escapeHtml(toAbsoluteUrl(el.content))}" style="width:100%;height:auto;object-fit:contain" alt="logo"/>
        </div>`;
    }

    if (el.isSignature) {
        const fs = el.fontSize || 14;
        const clr = escapeHtml(el.color || '#1a1a1a');
        const sigImg = el.signatureImg
            ? `<img src="${escapeHtml(toAbsoluteUrl(el.signatureImg))}" style="width:100%;height:60px;object-fit:contain;margin-bottom:4px" alt="tanda tangan"/>`
            : `<div style="height:60px"></div>`;
        return `<div style="position:absolute;left:${el.x}%;top:${el.y}%;width:${el.logoWidthPct || 20}%;transform:translate(-50%,-50%);text-align:${el.textAlign || 'center'}">
            ${sigImg}
            <div style="border-bottom:1.5px solid ${clr};margin-bottom:4px"></div>
            <div style="font-size:${fs}px;font-weight:${el.fontWeight || 'bold'};color:${clr};line-height:1.3">${escapeHtml(el.signatoryName || 'Nama Penandatangan')}</div>
            <div style="font-size:${Math.max(10, fs - 2)}px;font-weight:normal;color:${clr};opacity:0.75;line-height:1.3">${escapeHtml(el.signatoryTitle || 'Jabatan')}</div>
        </div>`;
    }

    return `<div style="position:absolute;left:${el.x}%;top:${el.y}%;width:${el.w || 80}%;transform:translate(-50%,-50%);font-size:${el.fontSize || 16}px;font-weight:${el.fontWeight || 'normal'};color:${escapeHtml(el.color || '#000')};text-align:${el.textAlign || 'center'};line-height:1.3;white-space:pre-wrap">${escapeHtml(content)}</div>`;
}

function buildCertHTML(template, participant, overrideDate) {
    const absoluteBg = toAbsoluteUrl(template.background_url);
    const bgStyle = [
        `background-color:${template.background_color || '#fff'}`,
        absoluteBg ? `background-image:url('${absoluteBg}')` : '',
        absoluteBg ? 'background-size:cover' : '',
        absoluteBg ? 'background-position:center' : '',
        '-webkit-print-color-adjust:exact',
        'print-color-adjust:exact',
    ].filter(Boolean).join(';');

    const elementsHTML = (template.elements || [])
        .map(el => buildElementHTML(el, participant, template, overrideDate))
        .join('');

    return `<div style="width:${CANVAS_W}px;height:${CANVAS_H}px;position:relative;overflow:hidden;${bgStyle}">${elementsHTML}</div>`;
}

function buildGradingPageHTML(template, participant, gradingItems, scores) {
    const logoEl = (template.elements || []).find(el => el.type === 'logo' || el.isImage);
    const logoSrc = logoEl?.content ? toAbsoluteUrl(logoEl.content) : '';
    const logoWidthPx = logoEl?.logoWidthPct ? Math.round((logoEl.logoWidthPct / 100) * CANVAS_W) : 120;

    const scoresMap = {};
    (scores || []).forEach(s => {
        const itemId = s.event_grading_item_id ?? s.grading_item?.id;
        scoresMap[itemId] = s;
    });

    const rows = (gradingItems || []).map((item, idx) => {
        const sc = scoresMap[item.id] || {};
        const scoreRaw = sc.score || '';
        const scoreDesc = sc.score_description || '';
        const { letter, description } = getGradeInfo(scoreRaw);
        const numericDisplay = scoreRaw !== '' ? escapeHtml(String(scoreRaw)) : '-';
        const letterDisplay = letter || '-';
        const descDisplay = scoreDesc || description || '-';
        const bg = idx % 2 === 0 ? '#ffffff' : '#f8f9fa';

        const descColor = descDisplay === 'Sangat Kompeten'
            ? '#065f46'
            : descDisplay === 'Kompeten'
                ? '#1e40af'
                : descDisplay === 'Tidak Kompeten'
                    ? '#991b1b'
                    : '#374151';

        return `<tr style="background:${bg};page-break-inside:avoid">
            <td style="padding:7px 8px;border:1px solid #d1d5db;text-align:center;font-size:11px;color:#374151;vertical-align:middle">${idx + 1}</td>
            <td style="padding:7px 8px;border:1px solid #d1d5db;font-size:11px;color:#111827;font-weight:600;vertical-align:middle">${escapeHtml(item.competency || '')}</td>
            <td style="padding:7px 8px;border:1px solid #d1d5db;font-size:11px;color:#374151;vertical-align:middle">${escapeHtml(item.competency_definition || '-')}</td>
            <td style="padding:7px 8px;border:1px solid #d1d5db;text-align:center;font-size:11px;color:#374151;vertical-align:middle">${item.hours != null ? escapeHtml(String(item.hours)) : '-'}</td>
            <td style="padding:7px 8px;border:1px solid #d1d5db;text-align:center;font-size:13px;font-weight:900;color:#1e40af;vertical-align:middle">${escapeHtml(numericDisplay)}</td>
            <td style="padding:7px 8px;border:1px solid #d1d5db;text-align:center;font-size:14px;font-weight:900;color:#7c3aed;vertical-align:middle">${escapeHtml(letterDisplay)}</td>
            <td style="padding:7px 8px;border:1px solid #d1d5db;font-size:11px;font-weight:600;color:${descColor};vertical-align:middle">${escapeHtml(descDisplay)}</td>
        </tr>`;
    }).join('');

    const logoHtml = logoSrc
        ? `<img src="${escapeHtml(logoSrc)}" style="height:56px;max-width:${logoWidthPx}px;object-fit:contain;display:block" alt="logo"/>`
        : '';

    return `<div style="width:${CANVAS_W}px;min-height:${CANVAS_H}px;background:#ffffff;padding:20px 24px;box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact;font-family:Arial,sans-serif">
        <div style="margin-bottom:14px">
            ${logoHtml}
        </div>
        <div style="margin-bottom:10px">
            <p style="font-size:10px;color:#6b7280;margin:0">Peserta: <span style="font-weight:700;color:#111827">${escapeHtml(participant.name || '')}</span> &nbsp;|&nbsp; No. Sertifikat: <span style="font-family:monospace;color:#374151">${escapeHtml(participant.certificate_number || '')}</span></p>
        </div>
        <table style="width:100%;border-collapse:collapse;table-layout:fixed">
            <thead>
                <tr style="background:#1e3a8a;color:#ffffff;-webkit-print-color-adjust:exact;print-color-adjust:exact">
                    <th style="padding:8px;border:1px solid #1e3a8a;text-align:center;font-size:11px;width:32px">No</th>
                    <th style="padding:8px;border:1px solid #1e3a8a;text-align:left;font-size:11px;width:160px">Kompetensi</th>
                    <th style="padding:8px;border:1px solid #1e3a8a;text-align:left;font-size:11px">Definisi Kompetensi</th>
                    <th style="padding:8px;border:1px solid #1e3a8a;text-align:center;font-size:11px;width:40px">Jam</th>
                    <th style="padding:8px;border:1px solid #1e3a8a;text-align:center;font-size:11px;width:56px">Nilai Capaian</th>
                    <th style="padding:8px;border:1px solid #1e3a8a;text-align:center;font-size:11px;width:46px">Nilai</th>
                    <th style="padding:8px;border:1px solid #1e3a8a;text-align:left;font-size:11px;width:160px">Deskripsi</th>
                </tr>
            </thead>
            <tbody>${rows}</tbody>
        </table>
    </div>`;
}

async function fetchAllParticipantScores(templateId, participants) {
    const results = await Promise.all(
        participants.map(p =>
            eventCertificateService.getParticipantScores(templateId, p.id)
                .then(scores => ({ participantId: p.id, scores }))
                .catch(() => ({ participantId: p.id, scores: [] }))
        )
    );
    const map = {};
    results.forEach(r => { map[r.participantId] = r.scores; });
    return map;
}

function ScaledPreview({ template, participant, overrideDate }) {
    const wrapRef = useRef(null);
    const [scale, setScale] = useState(1);

    useEffect(() => {
        if (!wrapRef.current) return;
        const obs = new ResizeObserver(entries => {
            const w = entries[0].contentRect.width;
            if (w > 0) setScale(w / CANVAS_W);
        });
        obs.observe(wrapRef.current);
        return () => obs.disconnect();
    }, []);

    const participantWithDate = overrideDate
        ? { ...participant, issued_at: overrideDate + 'T00:00:00' }
        : participant;

    return (
        <div
            ref={wrapRef}
            style={{
                width: '100%',
                height: Math.round(CANVAS_H * scale),
                position: 'relative',
                overflow: 'hidden',
            }}
        >
            <div style={{
                position: 'absolute',
                top: 0,
                left: 0,
                transformOrigin: 'top left',
                transform: `scale(${scale})`,
                width: CANVAS_W,
                height: CANVAS_H,
            }}>
                <CertificatePrintView template={template} participant={participantWithDate} />
            </div>
        </div>
    );
}

export const GenerateDownloadPanel = ({ template, participants }) => {
    const [previewIndex, setPreviewIndex] = useState(0);
    const [preparingAll, setPreparingAll] = useState(false);
    const [preparingSingle, setPreparingSingle] = useState(null);
    const [certDate, setCertDate] = useState(todayInputValue);

    const total = participants?.length || 0;
    const current = participants?.[previewIndex];
    const hasGrading = !!template?.is_grading_enabled;
    const gradingItems = template?.grading_items || [];

    const printAll = async () => {
        if (!template || total === 0) return;
        const printWindow = window.open('', '_blank', 'width=1200,height=800');
        if (!printWindow) { alert('Popup diblokir. Izinkan popup untuk fitur ini.'); return; }

        setPreparingAll(true);
        try {
            const resolved = await resolveTemplateForPrint(template);
            let scoresMap = {};
            if (hasGrading && gradingItems.length > 0 && template.id) {
                scoresMap = await fetchAllParticipantScores(template.id, participants);
            }

            const certsHTML = participants.map((p, i) => {
                const certDiv = `<div style="page-break-after:always">${buildCertHTML(resolved, p, certDate)}</div>`;
                const isLast = i === participants.length - 1;
                const gradingDiv = hasGrading && gradingItems.length > 0
                    ? `<div style="page-break-after:${isLast ? 'avoid' : 'always'}">${buildGradingPageHTML(resolved, p, gradingItems, scoresMap[p.id] || [])}</div>`
                    : '';
                if (!hasGrading || gradingItems.length === 0) {
                    return `<div style="page-break-after:${isLast ? 'avoid' : 'always'}">${buildCertHTML(resolved, p, certDate)}</div>`;
                }
                return certDiv + gradingDiv;
            }).join('\n');

            printWindow.document.write(`<!DOCTYPE html>
<html><head><title>Sertifikat - ${escapeHtml(template.name)}</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
  html, body { background: #fff; width: ${PAGE_W_MM}mm; height: auto; }
  @media print {
    @page { size: ${PAGE_W_MM}mm ${PAGE_H_MM}mm; margin: 0; }
    html, body { margin: 0; width: ${PAGE_W_MM}mm; }
  }
</style></head>
<body>${certsHTML}<script>window.onload=function(){setTimeout(function(){window.print();},100);}<\/script></body></html>`);
            printWindow.document.close();
        } finally {
            setPreparingAll(false);
        }
    };

    const printSingle = async (participant) => {
        if (!template || !participant) return;
        const printWindow = window.open('', '_blank', 'width=1200,height=800');
        if (!printWindow) { alert('Popup diblokir. Izinkan popup untuk fitur ini.'); return; }

        setPreparingSingle(participant.id);
        try {
            const resolved = await resolveTemplateForPrint(template);
            let scores = [];
            if (hasGrading && gradingItems.length > 0 && template.id) {
                scores = await eventCertificateService.getParticipantScores(template.id, participant.id)
                    .catch(() => []);
            }

            let bodyHTML = '';
            if (hasGrading && gradingItems.length > 0) {
                const certDiv = `<div style="page-break-after:always">${buildCertHTML(resolved, participant, certDate)}</div>`;
                const gradingDiv = buildGradingPageHTML(resolved, participant, gradingItems, scores);
                bodyHTML = certDiv + gradingDiv;
            } else {
                bodyHTML = buildCertHTML(resolved, participant, certDate);
            }

            printWindow.document.write(`<!DOCTYPE html>
<html><head><title>Sertifikat ${escapeHtml(participant.name)}</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
  html, body { background: #fff; width: ${PAGE_W_MM}mm; }
  @media print {
    @page { size: ${PAGE_W_MM}mm ${PAGE_H_MM}mm; margin: 0; }
    html, body { margin: 0; width: ${PAGE_W_MM}mm; }
  }
</style></head>
<body>${bodyHTML}<script>window.onload=function(){setTimeout(function(){window.print();},100);}<\/script></body></html>`);
            printWindow.document.close();
        } finally {
            setPreparingSingle(null);
        }
    };

    if (total === 0) {
        return (
            <div className="flex flex-col items-center justify-center py-16 text-center">
                <AlertCircle className="w-12 h-12 text-amber-400 mb-4" />
                <h3 className="font-bold text-gray-700 mb-2">Belum Ada Peserta</h3>
                <p className="text-gray-400 text-sm max-w-xs">Tambahkan peserta terlebih dahulu di tab "Peserta" sebelum melakukan generate sertifikat.</p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Stats */}
            <div className="grid grid-cols-3 gap-4">
                <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 text-center">
                    <p className="text-2xl font-black text-indigo-700">{total}</p>
                    <p className="text-xs text-indigo-600 font-medium mt-0.5">Total Peserta</p>
                </div>
                <div className="bg-green-50 border border-green-100 rounded-xl p-4 text-center">
                    <p className="text-2xl font-black text-green-700">{total}</p>
                    <p className="text-xs text-green-600 font-medium mt-0.5">Siap Digenerate</p>
                </div>
                <div className="bg-purple-50 border border-purple-100 rounded-xl p-4 text-center">
                    <p className="text-2xl font-black text-purple-700">
                        {hasGrading && gradingItems.length > 0 ? gradingItems.length : (template?.elements || []).length}
                    </p>
                    <p className="text-xs text-purple-600 font-medium mt-0.5">
                        {hasGrading && gradingItems.length > 0 ? 'Kompetensi' : 'Elemen Template'}
                    </p>
                </div>
            </div>

            {/* Grading page info */}
            {hasGrading && gradingItems.length > 0 && (
                <div className="bg-purple-50 border border-purple-200 rounded-xl px-5 py-3 flex items-start gap-3">
                    <div className="w-2 h-2 rounded-full bg-purple-500 mt-1.5 shrink-0" />
                    <p className="text-sm text-purple-800">
                        Skema penilaian aktif — setiap sertifikat akan dilengkapi <strong>halaman penilaian</strong> dengan {gradingItems.length} kompetensi. Pastikan nilai sudah diinput di tab Peserta.
                    </p>
                </div>
            )}

            {/* Date Picker */}
            <div className="bg-white border border-gray-200 rounded-xl p-5">
                <h3 className="font-bold text-gray-900 mb-1 flex items-center gap-2">
                    <Calendar className="w-5 h-5 text-indigo-500" /> Tanggal Sertifikat
                </h3>
                <p className="text-sm text-gray-500 mb-4">
                    Tanggal ini akan muncul di semua sertifikat yang digenerate. Secara default menggunakan tanggal hari ini.
                </p>
                <div className="flex items-center gap-3 flex-wrap">
                    <input
                        type="date"
                        value={certDate}
                        onChange={e => setCertDate(e.target.value)}
                        className="border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent"
                    />
                    <span className="text-sm text-gray-500">
                        →&nbsp;<span className="font-medium text-gray-700">{formatDateId(certDate)}</span>
                    </span>
                    {certDate !== todayInputValue() && (
                        <button
                            onClick={() => setCertDate(todayInputValue())}
                            className="text-xs text-indigo-500 hover:text-indigo-700 underline font-medium"
                        >
                            Reset ke hari ini
                        </button>
                    )}
                </div>
            </div>

            {/* Batch Actions */}
            <div className="bg-white border border-gray-200 rounded-xl p-5">
                <h3 className="font-bold text-gray-900 mb-1 flex items-center gap-2">
                    <Printer className="w-5 h-5 text-indigo-500" /> Generate Semua Sertifikat
                </h3>
                <p className="text-sm text-gray-500 mb-4">
                    Sistem akan membuka jendela print dengan {total} sertifikat{hasGrading && gradingItems.length > 0 ? ' + halaman penilaian' : ''} siap cetak. Gunakan "Save as PDF" untuk menyimpan ke file.
                </p>
                <button
                    onClick={printAll}
                    disabled={preparingAll}
                    className="flex items-center gap-2 px-6 py-3 bg-indigo-600 text-white rounded-xl font-semibold text-sm hover:bg-indigo-700 transition-colors shadow-sm disabled:opacity-60 disabled:cursor-not-allowed"
                >
                    <Download className="w-4 h-4" />
                    {preparingAll ? 'Menyiapkan...' : `Generate & Cetak Semua (${total} Sertifikat)`}
                </button>
            </div>

            {/* Individual Preview */}
            <div className="bg-white border border-gray-200 rounded-xl p-5">
                <div className="flex items-center justify-between mb-4">
                    <h3 className="font-bold text-gray-900 flex items-center gap-2">
                        <Eye className="w-5 h-5 text-indigo-500" /> Preview Sertifikat
                    </h3>
                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => setPreviewIndex(Math.max(0, previewIndex - 1))}
                            disabled={previewIndex === 0}
                            className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-40 transition-colors"
                        >
                            <ChevronLeft className="w-4 h-4" />
                        </button>
                        <span className="text-sm text-gray-600 font-medium">{previewIndex + 1} / {total}</span>
                        <button
                            onClick={() => setPreviewIndex(Math.min(total - 1, previewIndex + 1))}
                            disabled={previewIndex === total - 1}
                            className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-40 transition-colors"
                        >
                            <ChevronRight className="w-4 h-4" />
                        </button>
                    </div>
                </div>

                {current && (
                    <div className="mb-4 flex items-center justify-between">
                        <div>
                            <p className="font-semibold text-gray-900 text-sm">{current.name}</p>
                            <p className="text-xs text-gray-400 font-mono">{current.certificate_number}</p>
                        </div>
                        <button
                            onClick={() => printSingle(current)}
                            disabled={preparingSingle === current.id}
                            className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg hover:bg-indigo-100 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                        >
                            <FileText className="w-3.5 h-3.5" />
                            {preparingSingle === current.id ? 'Menyiapkan...' : 'Download PDF'}
                        </button>
                    </div>
                )}

                {/* Scaled Preview */}
                <div className="overflow-hidden bg-gray-100 rounded-xl p-3 border border-gray-200">
                    <ScaledPreview template={template} participant={current} overrideDate={certDate} />
                </div>
                {hasGrading && gradingItems.length > 0 && (
                    <p className="text-xs text-gray-400 mt-2 text-center">Preview menampilkan halaman sertifikat. Halaman penilaian akan muncul di PDF.</p>
                )}
            </div>

            {/* Full Participants List */}
            <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
                <div className="px-4 py-3 bg-gray-50 border-b border-gray-100">
                    <h3 className="font-semibold text-sm text-gray-700">Daftar Peserta ({total})</h3>
                </div>
                <div className="divide-y divide-gray-50 max-h-72 overflow-y-auto">
                    {participants.map((p, i) => (
                        <div key={p.id} className="flex items-center justify-between px-4 py-2.5 hover:bg-gray-50 transition-colors">
                            <div className="flex items-center gap-3">
                                <span className="text-xs text-gray-300 w-6 shrink-0">{i + 1}</span>
                                <div>
                                    <p className="text-sm font-medium text-gray-900">{p.name}</p>
                                    <p className="text-xs font-mono text-gray-400">{p.certificate_number}</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                <CheckCircle2 className="w-4 h-4 text-green-400" />
                                <button
                                    onClick={() => printSingle(p)}
                                    disabled={preparingSingle === p.id}
                                    className="text-xs text-indigo-500 hover:text-indigo-700 font-medium hover:underline disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {preparingSingle === p.id ? 'Menyiapkan...' : 'Download'}
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};
