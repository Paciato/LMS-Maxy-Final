<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class EventParticipantGradingScore extends Model
{
    protected $fillable = [
        'event_certificate_participant_id',
        'event_grading_item_id',
        'score',
        'score_description',
    ];

    public function participant()
    {
        return $this->belongsTo(EventParticipant::class, 'event_certificate_participant_id');
    }

    public function gradingItem()
    {
        return $this->belongsTo(EventGradingItem::class, 'event_grading_item_id');
    }
}
