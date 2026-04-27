<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class EventGradingItem extends Model
{
    protected $fillable = [
        'event_certificate_template_id',
        'competency',
        'competency_definition',
        'hours',
        'order',
    ];

    protected $casts = [
        'hours' => 'integer',
        'order' => 'integer',
    ];

    public function template()
    {
        return $this->belongsTo(EventCertificateTemplate::class, 'event_certificate_template_id');
    }
}
