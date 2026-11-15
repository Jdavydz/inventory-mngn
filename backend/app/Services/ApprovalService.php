<?php

namespace App\Services;

use App\Models\DocumentApproval;
use App\Models\User;

class ApprovalService {
    public function submitForApproval( string $documentType, int $documentId, User $submitter ): DocumentApproval {
        return DocumentApproval::create( [
            'document_type' => $documentType,
            'document_id' => $documentId,
            'submitted_by_id' => $submitter->id,
            'submitted_at' => now(),
            'status' => 'pending',
        ] );
    }

    public function approve( int $approvalId, User $approver ): DocumentApproval {
        $approval = DocumentApproval::findOrFail( $approvalId );

        if ( $approval->status !== 'pending' ) {
            throw new \RuntimeException( 'Document is not pending approval' );
        }

        $approval->update( [
            'status' => 'approved',
            'approved_by_id' => $approver->id,
            'approved_at' => now(),
        ] );

        return $approval;
    }

    public function reject( int $approvalId, User $rejector, string $reason ): DocumentApproval {
        $approval = DocumentApproval::findOrFail( $approvalId );

        if ( $approval->status !== 'pending' ) {
            throw new \RuntimeException( 'Document is not pending approval' );
        }

        $approval->update( [
            'status' => 'rejected',
            'rejected_by_id' => $rejector->id,
            'rejected_at' => now(),
            'rejection_reason' => $reason,
        ] );

        return $approval;
    }

    public function requiresApproval( string $documentType ): bool {
        // Can be made configurable via settings
        return in_array( $documentType, [
            'journal_entry',
            'credit_note',
            'debit_note',
            'adjustment',
        ], true );
    }

    public function canApprove( User $user, string $documentType ): bool {
        // Simple check: only admins and super_admins can approve
        // Can be extended with more granular permissions
        return in_array( $user->role, [ 'administrator', 'super_admin' ], true );
    }
}
