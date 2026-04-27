<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class EventParticipant extends Model
{
    protected $fillable = [
        'event_certificate_template_id',
        'name',
        'email',
        'organization',
        'certificate_number',
        'issued_at',
    ];

    protected $casts = [
        'issued_at' => 'datetime',
    ];

    public function template()
    {
        return $this->belongsTo(EventCertificateTemplate::class, 'event_certificate_template_id');
    }
}
