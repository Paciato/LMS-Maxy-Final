<?php

namespace App\Http\Controllers;

use App\Models\EventCertificateTemplate;
use App\Models\EventGradingItem;
use App\Models\EventParticipant;
use App\Models\EventParticipantGradingScore;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class EventCertificateController extends Controller
{
    // ==========================================
    // TEMPLATE CRUD
    // ==========================================

    public function indexTemplates()
    {
        $templates = EventCertificateTemplate::withCount('participants')
            ->orderByDesc('created_at')
            ->get();
        return response()->json($templates);
    }

    public function storeTemplate(Request $request)
    {
        $data = $request->validate([
            'name' => 'required|string|max:255',
            'description' => 'nullable|string',
            'event_name' => 'nullable|string|max:255',
            'organization' => 'nullable|string|max:255',
            'orientation' => 'in:landscape,portrait',
            'background_color' => 'nullable|string|max:20',
            'background_url' => 'nullable|string',
            'logo_url' => 'nullable|string',
            'elements' => 'nullable|array',
            'cert_number_prefix' => 'nullable|string|max:200',
            'cert_number_code' => 'nullable|string|max:20',
            'is_grading_enabled' => 'nullable|boolean',
        ]);

        $template = EventCertificateTemplate::create($data);
        return response()->json($template, 201);
    }

    public function showTemplate($id)
    {
        $template = EventCertificateTemplate::withCount('participants')
            ->with('gradingItems')
            ->findOrFail($id);
        return response()->json($template);
    }

    public function updateTemplate(Request $request, $id)
    {
        $template = EventCertificateTemplate::findOrFail($id);
        $data = $request->validate([
            'name' => 'sometimes|string|max:255',
            'description' => 'nullable|string',
            'event_name' => 'nullable|string|max:255',
            'organization' => 'nullable|string|max:255',
            'orientation' => 'sometimes|in:landscape,portrait',
            'background_color' => 'nullable|string|max:20',
            'background_url' => 'nullable|string',
            'logo_url' => 'nullable|string',
            'elements' => 'nullable|array',
            'cert_number_prefix' => 'nullable|string|max:200',
            'cert_number_code' => 'nullable|string|max:20',
            'is_grading_enabled' => 'nullable|boolean',
        ]);
        $template->update($data);
        $template->load('gradingItems');
        return response()->json($template);
    }

    public function destroyTemplate($id)
    {
        $template = EventCertificateTemplate::findOrFail($id);
        $template->delete();
        return response()->json(['message' => 'Template berhasil dihapus.']);
    }

    // ==========================================
    // PARTICIPANT CRUD
    // ==========================================

    public function indexParticipants($templateId)
    {
        $template = EventCertificateTemplate::findOrFail($templateId);
        $participants = $template->participants()->orderBy('name')->get();
        return response()->json($participants);
    }

    public function storeParticipant(Request $request, $templateId)
    {
        $template = EventCertificateTemplate::findOrFail($templateId);
        $data = $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'nullable|email|max:255',
            'organization' => 'nullable|string|max:255',
        ]);

        $certNumber = $this->generateCertNumber($template);

        $participant = EventParticipant::create([
            'event_certificate_template_id' => $template->id,
            'name' => $data['name'],
            'email' => $data['email'] ?? null,
            'organization' => $data['organization'] ?? null,
            'certificate_number' => $certNumber,
            'issued_at' => now(),
        ]);

        return response()->json($participant, 201);
    }

    public function bulkStoreParticipants(Request $request, $templateId)
    {
        $template = EventCertificateTemplate::findOrFail($templateId);
        $request->validate([
            'participants' => 'required|array|min:1',
            'participants.*.name' => 'required|string|max:255',
            'participants.*.email' => 'nullable|email|max:255',
            'participants.*.organization' => 'nullable|string|max:255',
        ]);

        $created = [];
        DB::transaction(function () use ($request, $template, &$created) {
            foreach ($request->participants as $p) {
                $certNumber = $this->generateCertNumber($template);
                $participant = EventParticipant::create([
                    'event_certificate_template_id' => $template->id,
                    'name' => $p['name'],
                    'email' => $p['email'] ?? null,
                    'organization' => $p['organization'] ?? null,
                    'certificate_number' => $certNumber,
                    'issued_at' => now(),
                ]);
                $created[] = $participant;
            }
        });

        return response()->json([
            'message' => count($created) . ' peserta berhasil ditambahkan.',
            'participants' => $created,
        ], 201);
    }

    public function destroyParticipant($templateId, $participantId)
    {
        $participant = EventParticipant::where('event_certificate_template_id', $templateId)
            ->findOrFail($participantId);
        $participant->delete();
        return response()->json(['message' => 'Peserta berhasil dihapus.']);
    }

    public function destroyAllParticipants($templateId)
    {
        EventCertificateTemplate::findOrFail($templateId);
        EventParticipant::where('event_certificate_template_id', $templateId)->delete();
        return response()->json(['message' => 'Semua peserta berhasil dihapus.']);
    }

    // ==========================================
    // GRADING SCHEMA CRUD
    // ==========================================

    public function indexGradingItems($templateId)
    {
        $template = EventCertificateTemplate::findOrFail($templateId);
        return response()->json($template->gradingItems);
    }

    public function storeGradingItem(Request $request, $templateId)
    {
        $template = EventCertificateTemplate::findOrFail($templateId);
        $data = $request->validate([
            'competency' => 'required|string|max:255',
            'competency_definition' => 'nullable|string',
            'hours' => 'nullable|integer|min:0',
            'order' => 'nullable|integer|min:0',
        ]);

        $data['event_certificate_template_id'] = $template->id;
        $data['order'] = $data['order'] ?? ($template->gradingItems()->max('order') + 1);

        $item = EventGradingItem::create($data);
        return response()->json($item, 201);
    }

    public function updateGradingItem(Request $request, $templateId, $itemId)
    {
        $item = EventGradingItem::where('event_certificate_template_id', $templateId)->findOrFail($itemId);
        $data = $request->validate([
            'competency' => 'sometimes|string|max:255',
            'competency_definition' => 'nullable|string',
            'hours' => 'nullable|integer|min:0',
            'order' => 'nullable|integer|min:0',
        ]);
        $item->update($data);
        return response()->json($item);
    }

    public function destroyGradingItem($templateId, $itemId)
    {
        $item = EventGradingItem::where('event_certificate_template_id', $templateId)->findOrFail($itemId);
        $item->delete();
        return response()->json(['message' => 'Item skema penilaian berhasil dihapus.']);
    }

    public function destroyAllGradingItems($templateId)
    {
        EventCertificateTemplate::findOrFail($templateId);
        EventGradingItem::where('event_certificate_template_id', $templateId)->delete();
        return response()->json(['message' => 'Semua item skema penilaian berhasil dihapus.']);
    }

    public function bulkStoreGradingItems(Request $request, $templateId)
    {
        $template = EventCertificateTemplate::findOrFail($templateId);
        $request->validate([
            'items' => 'required|array|min:1',
            'items.*.competency' => 'required|string|max:255',
            'items.*.competency_definition' => 'nullable|string',
            'items.*.hours' => 'nullable|integer|min:0',
        ]);

        DB::transaction(function () use ($request, $template) {
            EventGradingItem::where('event_certificate_template_id', $template->id)->delete();
            foreach ($request->items as $idx => $item) {
                EventGradingItem::create([
                    'event_certificate_template_id' => $template->id,
                    'competency' => $item['competency'],
                    'competency_definition' => $item['competency_definition'] ?? null,
                    'hours' => isset($item['hours']) && $item['hours'] !== '' ? (int) $item['hours'] : null,
                    'order' => $idx,
                ]);
            }
        });

        return response()->json([
            'message' => count($request->items) . ' item skema penilaian berhasil disimpan.',
            'items' => $template->fresh()->gradingItems,
        ], 201);
    }

    // ==========================================
    // PER-PARTICIPANT GRADING SCORES
    // ==========================================

    public function getParticipantScores($templateId, $participantId)
    {
        $participant = EventParticipant::where('event_certificate_template_id', $templateId)
            ->findOrFail($participantId);

        $scores = EventParticipantGradingScore::where('event_certificate_participant_id', $participant->id)
            ->with('gradingItem')
            ->get();

        return response()->json($scores);
    }

    public function saveParticipantScores(Request $request, $templateId, $participantId)
    {
        $participant = EventParticipant::where('event_certificate_template_id', $templateId)
            ->findOrFail($participantId);

        $request->validate([
            'scores' => 'required|array',
            'scores.*.grading_item_id' => 'required|integer|exists:event_grading_items,id',
            'scores.*.score' => 'nullable|string|max:100',
            'scores.*.score_description' => 'nullable|string|max:255',
        ]);

        DB::transaction(function () use ($request, $participant) {
            foreach ($request->scores as $entry) {
                EventParticipantGradingScore::updateOrCreate(
                    [
                        'event_certificate_participant_id' => $participant->id,
                        'event_grading_item_id' => $entry['grading_item_id'],
                    ],
                    [
                        'score' => $entry['score'] ?? null,
                        'score_description' => $entry['score_description'] ?? null,
                    ]
                );
            }
        });

        $scores = EventParticipantGradingScore::where('event_certificate_participant_id', $participant->id)
            ->with('gradingItem')
            ->get();

        return response()->json([
            'message' => 'Nilai peserta berhasil disimpan.',
            'scores' => $scores,
        ]);
    }

    // ==========================================
    // UPLOAD LOGO/BACKGROUND
    // ==========================================

    public function uploadAsset(Request $request)
    {
        $request->validate([
            'file' => 'required|image|max:5120',
            'type' => 'required|in:logo,background,signature',
        ]);

        $file = $request->file('file');
        $type = $request->type;
        $filename = uniqid() . '_' . time() . '.' . $file->getClientOriginalExtension();
        $destDir = public_path("uploads/event-certificates/{$type}");

        if (!file_exists($destDir)) {
            mkdir($destDir, 0775, true);
        }

        $file->move($destDir, $filename);
        $url = "/uploads/event-certificates/{$type}/{$filename}";

        return response()->json(['url' => $url]);
    }

    // ==========================================
    // HELPER: Roman Numeral Month
    // ==========================================

    private function toRoman(int $month): string
    {
        $romans = ['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'];
        return $romans[$month - 1] ?? (string) $month;
    }

    // ==========================================
    // HELPER: Generate Unique Cert Number (Per-Code)
    // ==========================================

    private function generateCertNumber(EventCertificateTemplate $template): string
    {
        $code = $template->cert_number_code ?: 'BT';

        $seq = DB::transaction(function () use ($code) {
            $row = DB::table('global_cert_sequences')
                ->where('code', $code)
                ->lockForUpdate()
                ->first();

            if ($row) {
                $current = $row->current_value;
                DB::table('global_cert_sequences')
                    ->where('code', $code)
                    ->update(['current_value' => $current + 1]);
            } else {
                $current = 1;
                DB::table('global_cert_sequences')->insert([
                    'code'          => $code,
                    'current_value' => 2,
                ]);
            }

            return $current;
        });

        $month        = (int) date('n');
        $year         = date('Y');
        $seqFormatted = str_pad($seq, 4, '0', STR_PAD_LEFT);
        $monthRoman   = $this->toRoman($month);

        return "{$seqFormatted}/{$code}/{$monthRoman}/{$year}";
    }
}
