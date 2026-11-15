<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class UserInvitationMail extends Mailable {
    use Queueable, SerializesModels;

    /**
    * Create a new message instance.
    */

    public function __construct(
        public readonly string $inviteUrl,
        public readonly string $inviteeName,
        public readonly string $inviterName,
        public readonly string $role,
        public readonly string $expiresAt,
    ) {
    }

    /**
    * Get the message envelope.
    */

    public function envelope(): Envelope {
        return new Envelope(
            subject: 'You have been invited to ' . config( 'app.name' ),
        );
    }

    /**
    * Get the message content definition.
    */

    public function content(): Content {
        return new Content(
            markdown: 'emails.invitation',
            with: [
                'inviteUrl'   => $this->inviteUrl,
                'inviteeName' => $this->inviteeName,
                'inviterName' => $this->inviterName,
                'role'        => $this->role,
                'expiresAt'   => $this->expiresAt,
            ],
        );
    }
}
