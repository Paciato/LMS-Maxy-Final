import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
    ArrowLeft,
    Save,
    Loader,
    Settings,
    Users,
    Download,
    Award,
    ChevronDown,
    ChevronUp,
    Upload,
    ClipboardList,
    ToggleLeft,
    ToggleRight,
} from "lucide-react";
import { AdminNavbar } from "../../components/layout/AdminNavbar";
import { AdminSidebar } from "../../components/admin/ui/AdminSidebar";
import { useCurrentUserQuery } from "../../hooks/queries/useUser";
import { CertificateCanvas } from "../../components/admin/certificate/CertificateCanvas";
import { ParticipantManager } from "../../components/admin/certificate/ParticipantManager";
import { GradingSchemaManager } from "../../components/admin/certificate/GradingSchemaManager";
import { GenerateDownloadPanel } from "../../components/admin/certificate/GenerateDownloadPanel";
import { eventCertificateService } from "../../services/eventCertificateService";
import { showToast } from "../../components/ui/Toast";

const DEFAULT_ELEMENTS = [
    {
        id: "elem_title",
        type: "event_title",
        content: "{{event_title}}",
        x: 10,
        y: 12,
        fontSize: 36,
        fontWeight: "bold",
        color: "#1a1a1a",
        textAlign: "center",
        w: 80,
    },
    {
        id: "elem_sub",
        type: "static_text",
        content: "Diberikan kepada",
        x: 10,
        y: 30,
        fontSize: 14,
        fontWeight: "normal",
        color: "#6b7280",
        textAlign: "center",
        w: 80,
    },
    {
        id: "elem_name",
        type: "participant_name",
        content: "{{name}}",
        x: 10,
        y: 42,
        fontSize: 32,
        fontWeight: "bold",
        color: "#2563eb",
        textAlign: "center",
        w: 80,
    },
    {
        id: "elem_org",
        type: "organization",
        content: "{{organization}}",
        x: 10,
        y: 62,
        fontSize: 14,
        fontWeight: "normal",
        color: "#374151",
        textAlign: "center",
        w: 80,
    },
    {
        id: "elem_cert",
        type: "certificate_number",
        content: "{{cert_number}}",
        x: 10,
        y: 75,
        fontSize: 12,
        fontWeight: "normal",
        color: "#9ca3af",
        textAlign: "center",
        w: 80,
    },
    {
        id: "elem_date",
        type: "date",
        content: "{{date}}",
        x: 10,
        y: 84,
        fontSize: 12,
        fontWeight: "normal",
        color: "#9ca3af",
        textAlign: "center",
        w: 80,
    },
];

const ALL_TABS = [
    { id: "design", label: "Desain Template", icon: Award },
    { id: "grading", label: "Skema Penilaian", icon: ClipboardList, requiresGrading: true },
    { id: "participants", label: "Peserta", icon: Users },
    { id: "generate", label: "Generate & Download", icon: Download },
];

export const AdminEventCertificateEditor = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { data: user } = useCurrentUserQuery();
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [activeTab, setActiveTab] = useState("design");

    const [template, setTemplate] = useState(null);
    const [elements, setElements] = useState([]);
    const [participants, setParticipants] = useState([]);
    const [gradingItems, setGradingItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [participantsLoading, setParticipantsLoading] = useState(false);
    const [gradingItemsLoading, setGradingItemsLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [bgSettingsOpen, setBgSettingsOpen] = useState(false);
    const [uploadingAsset, setUploadingAsset] = useState(null);
    const [selectedFileNames, setSelectedFileNames] = useState({ background: "", logo: "" });

    const isNew = id === "new";

    const CERT_CODES = ['BT','SK','INT','MT','MB','MT.SPK','FC','TRA'];

    const [form, setForm] = useState({
        name: "",
        description: "",
        event_name: "",
        organization: "",
        orientation: "landscape",
        background_url: "",
        logo_url: "",
        cert_number_prefix: "{{nomor_sertifikat}}",
        cert_number_code: "BT",
        is_grading_enabled: false,
    });

    const visibleTabs = ALL_TABS.filter(tab => !tab.requiresGrading || form.is_grading_enabled);

    useEffect(() => {
        if (activeTab === 'grading' && !form.is_grading_enabled) {
            setActiveTab('design');
        }
    }, [form.is_grading_enabled]);

    useEffect(() => {
        if (isNew) {
            setLoading(false);
            return;
        }
        loadTemplate();
        loadParticipants();
        loadGradingItems();
    }, [id]);

    const loadTemplate = async () => {
        try {
            const data = await eventCertificateService.getTemplate(id);
            setTemplate(data);
            const cleanUrl = (url) => (url && !url.startsWith('blob:') ? url : '');
            setForm({
                name: data.name || "",
                description: data.description || "",
                event_name: data.event_name || "",
                organization: data.organization || "",
                orientation: data.orientation || "landscape",
                background_url: cleanUrl(data.background_url),
                logo_url: cleanUrl(data.logo_url),
                cert_number_prefix: data.cert_number_prefix || "{{nomor_sertifikat}}",
                cert_number_code: data.cert_number_code || "BT",
                is_grading_enabled: !!data.is_grading_enabled,
            });
            if (data.grading_items && data.grading_items.length > 0) {
                setGradingItems(data.grading_items);
            }
            if (data.elements && data.elements.length > 0) {
                const isBlob = (url) => typeof url === 'string' && url.startsWith('blob:');
                const hasBlobs = data.elements.some(el =>
                    isBlob(el.content) || isBlob(el.signatureImg)
                );
                const sanitized = data.elements.map(el => ({
                    ...el,
                    content: isBlob(el.content) ? '' : el.content,
                    signatureImg: isBlob(el.signatureImg) ? '' : el.signatureImg,
                }));
                setElements(sanitized);
                if (hasBlobs) {
                    showToast(
                        "Beberapa gambar (logo/tanda tangan) perlu diunggah ulang — sesi sebelumnya sudah berakhir",
                        "warning"
                    );
                }
            }
        } catch (err) {
            showToast("Gagal memuat template", "error");
        } finally {
            setLoading(false);
        }
    };

    const loadParticipants = async () => {
        setParticipantsLoading(true);
        try {
            const data = await eventCertificateService.getParticipants(id);
            setParticipants(data);
        } catch {
            // silence
        } finally {
            setParticipantsLoading(false);
        }
    };

    const loadGradingItems = async () => {
        setGradingItemsLoading(true);
        try {
            const data = await eventCertificateService.getGradingItems(id);
            setGradingItems(data);
        } catch {
            // silence
        } finally {
            setGradingItemsLoading(false);
        }
    };

    const handleSave = async () => {
        if (!form.name.trim()) {
            showToast("Nama template wajib diisi", "error");
            return;
        }
        setSaving(true);
        try {
            // Auto-upload any element images that are still local blobs
            let resolvedElements = [...elements];
            for (let i = 0; i < resolvedElements.length; i++) {
                const el = resolvedElements[i];
                if (!el._localFile) continue;
                try {
                    const uploadType = el.isSignature ? 'signature' : 'logo';
                    const result = await eventCertificateService.uploadAsset(el._localFile, uploadType);
                    if (el.isSignature) {
                        resolvedElements[i] = { ...el, signatureImg: result.url };
                    } else {
                        resolvedElements[i] = { ...el, content: result.url };
                    }
                } catch {
                    // Keep going — the blob URL will at least work in the current session
                }
            }

            const cleanElements = resolvedElements.map(({ _localFile, ...el }) => el);
            const { background_preview_url, ...cleanForm } = form;
            const payload = { ...cleanForm, elements: cleanElements };
            if (isNew) {
                const created =
                    await eventCertificateService.createTemplate(payload);
                showToast("Template berhasil dibuat!", "success");
                navigate(`/admin/event-certificates/${created.id}`, {
                    replace: true,
                });
            } else {
                const updated = await eventCertificateService.updateTemplate(
                    id,
                    payload,
                );
                setTemplate(updated);
                setElements(cleanElements);
                showToast("Template berhasil disimpan!", "success");
            }
        } catch (err) {
            showToast(
                err?.response?.data?.message || "Gagal menyimpan template",
                "error",
            );
        } finally {
            setSaving(false);
        }
    };

    const handleUploadAsset = async (file, type) => {
        const localPreviewUrl = URL.createObjectURL(file);
        setSelectedFileNames((p) => ({ ...p, [type]: file.name }));
        if (type === "background") {
            setForm((p) => ({ ...p, background_preview_url: localPreviewUrl }));
        } else if (type === "logo") {
            setForm((p) => ({ ...p, logo_url: localPreviewUrl }));
            setElements((prev) => {
                const hasLogo = prev.find((e) => e.type === "logo");
                if (hasLogo)
                    return prev.map((e) =>
                        e.type === "logo"
                            ? { ...e, content: localPreviewUrl }
                            : e,
                    );
                return [
                    ...prev,
                    {
                        id: `elem_logo_${Date.now()}`,
                        type: "logo",
                        content: localPreviewUrl,
                        x: 2,
                        y: 2,
                        isImage: true,
                        logoWidthPct: 15,
                    },
                ];
            });
        }
        setUploadingAsset(type);
        try {
            const result = await eventCertificateService.uploadAsset(
                file,
                type,
            );
            if (type === "logo") {
                setForm((p) => ({ ...p, logo_url: result.url }));
                setElements((prev) =>
                    prev.map((e) =>
                        e.type === "logo" ? { ...e, content: result.url } : e,
                    ),
                );
            } else {
                setForm((p) => ({
                    ...p,
                    background_url: result.url,
                    background_preview_url: undefined,
                }));
            }
            showToast("Upload berhasil!", "success");
        } catch {
            if (type === "background") {
                setForm((p) => ({ ...p, background_preview_url: undefined }));
            }
            showToast("Upload gagal", "error");
        } finally {
            setUploadingAsset(null);
        }
    };

    const ROMAN_MONTHS = ['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'];
    const now = new Date();
    const sampleData = {
        name: "Budi Santoso",
        cert_number: `0001/${form.cert_number_code || 'BT'}/${ROMAN_MONTHS[now.getMonth()]}/${now.getFullYear()}`,
        event_title: form.event_name || form.name || "Nama Event",
        organization: form.organization || "Nama Organisasi",
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-gray-50 flex flex-col">
                <AdminNavbar
                    user={user}
                    onNavigate={(p) => navigate(p)}
                    onToggleSidebar={() => setIsSidebarOpen((v) => !v)}
                />
                <div className="flex-1 flex items-center justify-center">
                    <Loader className="w-8 h-8 animate-spin text-indigo-500" />
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col">
            <AdminNavbar
                user={user}
                onNavigate={(p) => navigate(p)}
                onToggleSidebar={() => setIsSidebarOpen((v) => !v)}
            />
            <AdminSidebar
                isOpen={isSidebarOpen}
                onClose={() => setIsSidebarOpen(false)}
                activeTab="event-certs"
                onlyMobile={true}
            />

            <div className="flex-1 p-4 md:p-6 max-w-screen-2xl mx-auto w-full">
                {/* Header */}
                <div className="flex items-center gap-4 mb-6">
                    <button
                        onClick={() => navigate("/admin/event-certificates")}
                        className="p-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 transition-colors text-gray-500"
                    >
                        <ArrowLeft className="w-5 h-5" />
                    </button>
                    <div className="flex-1">
                        <h1 className="text-xl font-black text-gray-900">
                            {isNew
                                ? "Template Baru"
                                : form.name || "Edit Template"}
                        </h1>
                        <p className="text-sm text-gray-500">
                            {isNew
                                ? "Buat template sertifikat baru"
                                : "Edit desain & kelola peserta"}
                        </p>
                    </div>
                    <button
                        onClick={handleSave}
                        disabled={saving}
                        className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 text-white rounded-xl font-semibold text-sm hover:bg-indigo-700 transition-colors shadow-sm disabled:opacity-60"
                    >
                        {saving ? (
                            <Loader className="w-4 h-4 animate-spin" />
                        ) : (
                            <Save className="w-4 h-4" />
                        )}
                        {saving ? "Menyimpan..." : "Simpan"}
                    </button>
                </div>

                {/* Template Info Bar */}
                <div className="bg-white border border-gray-200 rounded-2xl p-4 mb-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                        <label className="block text-xs font-semibold text-gray-500 mb-1">
                            Nama Template *
                        </label>
                        <input
                            type="text"
                            value={form.name}
                            onChange={(e) =>
                                setForm((p) => ({ ...p, name: e.target.value }))
                            }
                            placeholder="Contoh: Sertifikat Workshop UI/UX"
                            className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-indigo-400"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-gray-500 mb-1">
                            Nama Event / Kegiatan
                        </label>
                        <input
                            type="text"
                            value={form.event_name}
                            onChange={(e) =>
                                setForm((p) => ({
                                    ...p,
                                    event_name: e.target.value,
                                }))
                            }
                            placeholder="Workshop UI/UX 2026"
                            className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-indigo-400"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-gray-500 mb-1">
                            Nama Organisasi / Penyelenggara
                        </label>
                        <input
                            type="text"
                            value={form.organization}
                            onChange={(e) =>
                                setForm((p) => ({
                                    ...p,
                                    organization: e.target.value,
                                }))
                            }
                            placeholder="PT. ABC / Universitas XYZ"
                            className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-indigo-400"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-gray-500 mb-1">
                            Kode No. Sertifikat
                        </label>
                        <select
                            value={form.cert_number_code}
                            onChange={(e) =>
                                setForm((p) => ({
                                    ...p,
                                    cert_number_code: e.target.value,
                                }))
                            }
                            className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:border-indigo-400 bg-white"
                        >
                            {CERT_CODES.map((code) => (
                                <option key={code} value={code}>
                                    {`{nomor}/${code}/{bulan}/{tahun}`}
                                </option>
                            ))}
                        </select>
                        <p className="text-xs text-gray-400 mt-1">
                            Contoh:{" "}
                            <code className="bg-gray-100 px-1 rounded text-indigo-600">
                                {`0001/${form.cert_number_code || 'BT'}/${ROMAN_MONTHS[now.getMonth()]}/${now.getFullYear()}`}
                            </code>
                            {" — nomor urut global, tidak reset antar event/tahun"}
                        </p>
                    </div>
                    {/* Grading Toggle */}
                    <div className="sm:col-span-2 lg:col-span-4 flex items-center justify-between bg-gradient-to-r from-indigo-50 to-purple-50 border border-indigo-100 rounded-xl px-4 py-3">
                        <div>
                            <p className="text-sm font-semibold text-gray-800 flex items-center gap-2">
                                <ClipboardList className="w-4 h-4 text-indigo-500" />
                                Skema Penilaian Capaian Pembelajaran
                            </p>
                            <p className="text-xs text-gray-500 mt-0.5">
                                Aktifkan untuk menambahkan tabel kompetensi, jam, nilai capaian, dan deskripsinya ke sertifikat
                            </p>
                        </div>
                        <button
                            onClick={() => setForm(p => ({ ...p, is_grading_enabled: !p.is_grading_enabled }))}
                            className="flex items-center gap-2 shrink-0 ml-4"
                        >
                            {form.is_grading_enabled ? (
                                <span className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-semibold">
                                    <ToggleRight className="w-4 h-4" /> Aktif
                                </span>
                            ) : (
                                <span className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-200 text-gray-600 rounded-lg text-xs font-semibold">
                                    <ToggleLeft className="w-4 h-4" /> Nonaktif
                                </span>
                            )}
                        </button>
                    </div>
                </div>

                {/* Background Settings Collapsible */}
                <div className="bg-white border border-gray-200 rounded-2xl mb-4 overflow-hidden">
                    <button
                        onClick={() => setBgSettingsOpen((v) => !v)}
                        className="w-full flex items-center justify-between px-4 py-3 hover:bg-gray-50 transition-colors"
                    >
                        <span className="text-sm font-semibold text-gray-700 flex items-center gap-2">
                            <Settings className="w-4 h-4 text-gray-400" />{" "}
                            Pengaturan Background
                        </span>
                        {bgSettingsOpen ? (
                            <ChevronUp className="w-4 h-4 text-gray-400" />
                        ) : (
                            <ChevronDown className="w-4 h-4 text-gray-400" />
                        )}
                    </button>
                    {bgSettingsOpen && (
                        <div className="px-4 pb-4 border-t border-gray-100 pt-4">
                            {/* Background Image */}
                            <div>
                                <label className="block text-xs font-semibold text-gray-500 mb-1">
                                    Background Image
                                </label>
                                <p className="text-xs text-gray-400 mb-2">
                                    Upload file gambar untuk background sertifikat
                                </p>
                                <div className="flex gap-2 mb-2">
                                    <label className="cursor-pointer flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors">
                                        {uploadingAsset === "background" ? (
                                            <Loader className="w-3.5 h-3.5 animate-spin" />
                                        ) : (
                                            <Upload className="w-3.5 h-3.5" />
                                        )}
                                        Upload File
                                        <input
                                            type="file"
                                            accept="image/*"
                                            className="hidden"
                                            onChange={(e) => {
                                                if (e.target.files[0])
                                                    handleUploadAsset(
                                                        e.target.files[0],
                                                        "background",
                                                    );
                                                e.target.value = "";
                                            }}
                                        />
                                    </label>
                                    {(form.background_preview_url ||
                                        form.background_url) && (
                                        <button
                                            onClick={() => {
                                                setForm((p) => ({
                                                    ...p,
                                                    background_url: "",
                                                    background_preview_url: undefined,
                                                }));
                                                setSelectedFileNames((p) => ({ ...p, background: "" }));
                                            }}
                                            className="px-3 py-2 text-xs font-medium text-red-600 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 transition-colors"
                                        >
                                            Hapus
                                        </button>
                                    )}
                                </div>
                                {selectedFileNames.background ? (
                                    <p className="text-xs text-indigo-600 font-medium truncate">
                                        📎 {selectedFileNames.background}
                                    </p>
                                ) : form.background_url ? (
                                    <p className="text-xs text-gray-400 truncate">
                                        File tersimpan
                                    </p>
                                ) : null}
                                {(form.background_preview_url ||
                                    form.background_url) && (
                                    <img
                                        src={
                                            form.background_preview_url ||
                                            form.background_url
                                        }
                                        alt="bg preview"
                                        className="mt-2 w-full h-16 object-cover rounded-lg border border-gray-200"
                                        onError={(e) => {
                                            e.target.style.display = "none";
                                        }}
                                    />
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* Tabs */}
                <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
                    <div className="flex border-b border-gray-100 overflow-x-auto">
                        {visibleTabs.map((tab) => {
                            const Icon = tab.icon;
                            const isActive = activeTab === tab.id;
                            const isDisabled = tab.id !== "design" && isNew;
                            return (
                                <button
                                    key={tab.id}
                                    onClick={() =>
                                        !isDisabled && setActiveTab(tab.id)
                                    }
                                    disabled={isDisabled}
                                    title={
                                        isDisabled
                                            ? "Simpan template terlebih dahulu"
                                            : ""
                                    }
                                    className={`flex items-center gap-2 px-4 py-3.5 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap ${
                                        isActive
                                            ? "border-indigo-500 text-indigo-700 bg-indigo-50/50"
                                            : "border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50"
                                    } ${isDisabled ? "opacity-40 cursor-not-allowed" : "cursor-pointer"}`}
                                >
                                    <Icon className="w-4 h-4" />
                                    {tab.label}
                                    {tab.id === "participants" &&
                                        participants.length > 0 && (
                                            <span className="ml-1 px-1.5 py-0.5 text-xs bg-indigo-100 text-indigo-700 rounded-full font-bold">
                                                {participants.length}
                                            </span>
                                        )}
                                    {tab.id === "grading" &&
                                        gradingItems.length > 0 && (
                                            <span className="ml-1 px-1.5 py-0.5 text-xs bg-purple-100 text-purple-700 rounded-full font-bold">
                                                {gradingItems.length}
                                            </span>
                                        )}
                                </button>
                            );
                        })}
                    </div>

                    <div className="p-4 md:p-6">
                        {activeTab === "design" && (
                            <CertificateCanvas
                                template={form}
                                elements={elements}
                                onElementsChange={setElements}
                                sampleData={sampleData}
                            />
                        )}
                        {activeTab === "grading" && !isNew && form.is_grading_enabled && (
                            <GradingSchemaManager
                                templateId={id}
                                gradingItems={gradingItems}
                                onRefresh={loadGradingItems}
                                loading={gradingItemsLoading}
                            />
                        )}
                        {activeTab === "participants" && !isNew && (
                            <ParticipantManager
                                templateId={id}
                                participants={participants}
                                onRefresh={loadParticipants}
                                loading={participantsLoading}
                                hasGrading={form.is_grading_enabled}
                                gradingItems={gradingItems}
                            />
                        )}
                        {activeTab === "generate" && !isNew && (
                            <GenerateDownloadPanel
                                template={{ ...form, elements, id: Number(id), grading_items: gradingItems }}
                                participants={participants}
                            />
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};
