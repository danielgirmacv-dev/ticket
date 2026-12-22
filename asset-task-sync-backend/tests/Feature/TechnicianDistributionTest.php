<?php

namespace Tests\Feature;

use App\Models\Profile;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class TechnicianDistributionTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        foreach (['super_admin', 'admin', 'technician', 'requester'] as $role) {
            Role::firstOrCreate(['name' => $role]);
        }
    }

    private function createUserWithRole(string $name, string $email, string $role, ?string $category = null): array
    {
        $user = User::factory()->create([
            'name' => $name,
            'email' => $email,
            'status' => 'active',
        ]);
        $user->assignRole($role);

        $profile = Profile::create([
            'user_id' => $user->id,
            'name' => $name,
            'email' => $email,
            'support_category' => $category,
        ]);

        return [$user, $profile];
    }

    public function test_unassigned_technician_is_hidden_from_managers_until_super_admin_distributes(): void
    {
        [$superAdmin] = $this->createUserWithRole('Super Admin', 'super@example.com', 'super_admin');
        [$erpManager] = $this->createUserWithRole('ERP Manager', 'erp@example.com', 'admin', 'sap');
        [$itManager] = $this->createUserWithRole('IT Manager', 'it@example.com', 'admin', 'it_support');
        [$techUser, $techProfile] = $this->createUserWithRole('New Tech', 'tech@example.com', 'technician', null);
        [$regUser, $regProfile] = $this->createUserWithRole('Registered Staff', 'staff@example.com', 'requester', null);

        // Before distribution, neither ERP Manager nor IT Manager sees the unassigned technician
        $erpResponse = $this->actingAs($erpManager)->getJson('/api/profiles');
        $erpResponse->assertOk();
        $this->assertNotContains($techProfile->id, collect($erpResponse->json())->pluck('id')->all());

        $itResponse = $this->actingAs($itManager)->getJson('/api/profiles');
        $itResponse->assertOk();
        $this->assertNotContains($techProfile->id, collect($itResponse->json())->pluck('id')->all());

        // Super Admin distributes techProfile to ERP (sap) and promotes+assigns regProfile to IT (it_support)
        $distResponse = $this->actingAs($superAdmin)->postJson('/api/profiles/distribute-technicians', [
            'assignments' => [
                [
                    'profile_id' => $techProfile->id,
                    'support_category' => 'sap',
                ],
                [
                    'profile_id' => $regProfile->id,
                    'support_category' => 'it_support',
                    'promote_to_technician' => true,
                ],
            ],
        ]);
        $distResponse->assertOk()->assertJsonPath('updated_count', 2);

        // ERP Manager now sees New Tech, IT Manager sees Registered Staff (now technician)
        $erpIds = collect($this->actingAs($erpManager)->getJson('/api/profiles')->json())->pluck('id')->all();
        $this->assertContains($techProfile->id, $erpIds);
        $this->assertNotContains($regProfile->id, $erpIds);

        $itIds = collect($this->actingAs($itManager)->getJson('/api/profiles')->json())->pluck('id')->all();
        $this->assertContains($regProfile->id, $itIds);
        $this->assertNotContains($techProfile->id, $itIds);

        $this->assertTrue($regUser->fresh()->hasRole('technician'));
    }

    public function test_regular_manager_cannot_distribute_technicians(): void
    {
        [$erpManager] = $this->createUserWithRole('ERP Manager', 'erp@example.com', 'admin', 'sap');
        [, $techProfile] = $this->createUserWithRole('New Tech', 'tech@example.com', 'technician', null);

        $response = $this->actingAs($erpManager)->postJson('/api/profiles/distribute-technicians', [
            'assignments' => [
                [
                    'profile_id' => $techProfile->id,
                    'support_category' => 'sap',
                ],
            ],
        ]);

        $response->assertForbidden();
    }
}
