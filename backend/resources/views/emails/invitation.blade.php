<x-mail::message>
    # You've been invited!

    Hi {{ $inviteeName ?: 'there' }},

    **{{ $inviterName }}** has invited you to join **{{ config('app.name') }}** as a
    **{{ str_replace('_', ' ', ucwords($role, '_')) }}**.

    Click the button below to set up your account. This invitation expires on
    **{{ \Carbon\Carbon::parse($expiresAt)->format('d M Y, g:i A') }}**.

    <x-mail::button :url="$inviteUrl">
        Accept Invitation
    </x-mail::button>

    If the button doesn't work, copy and paste this link into your browser:

    {{ $inviteUrl }}

    If you were not expecting this invitation, you can safely ignore this email.

    Thanks,
    {{ config('app.name') }}
</x-mail::message>
