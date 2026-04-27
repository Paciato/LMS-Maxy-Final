<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class EventCertificateTemplate extends Model
{
    protected $fillable = [
        'name',
        'description',
        'event_name',
        'organization',
        'orientation',
        'background_color',
        'background_url',
        'logo_url',
        'elements',
        'cert_number_prefix',
        'cert_number_sequence',
        'cert_number_code',
        'is_grading_enabled',
    ];

    protected $casts = [
        'elements'           => 'array',
        'is_grading_enabled' => 'boolean',
    ];

    public function participants()
    {
        return $this->hasMany(EventParticipant::class);
    }

    public function gradingItems()
    {
        return $this->hasMany(EventGradingItem::class)->orderBy('order')->orderBy('id');
    }
}
