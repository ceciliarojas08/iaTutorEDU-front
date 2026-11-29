import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import {
  AdminUserProvisioningService,
  CreateStaffUserRequest,
  StaffRole,
} from '../../core/services/admin-user-provisioning.service';
import { AuthService, ROLE_LABEL } from '../../core/services/auth.service';
import { ThemeService } from '../../core/services/theme.service';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** `Validators.required` acepta "   "; este validador exige contenido real. */
function notBlank(control: AbstractControl<string>): ValidationErrors | null {
  return control.value.trim() ? null : { blank: true };
}

interface StaffTab {
  role: StaffRole;
  title: string;
  description: string;
}

/**
 * Vista de administración (`/admin/inicio`, solo rol ADMIN).
 * Alta de tutores y asesores académicos contra el backend Spring Boot.
 * La autorización real la aplica el backend con el Access Token (rol ADMIN).
 */
@Component({
  selector: 'app-admin',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './admin.html',
  // Reutiliza el layout visual de Staff (sidebar, panel, notice…) y añade solo lo propio.
  styleUrls: ['../staff/staff.scss', './admin.scss'],
})
export class Admin {
  protected readonly theme = inject(ThemeService);
  private readonly auth = inject(AuthService);
  private readonly provisioning = inject(AdminUserProvisioningService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly user = this.auth.user;
  protected readonly displayName = computed(() => this.user()?.name || this.user()?.email || 'Administrador');
  protected readonly initials = computed(() => this.displayName().slice(0, 2).toUpperCase());
  protected readonly roleLabel = ROLE_LABEL.ADMIN;

  protected readonly tabs: readonly StaffTab[] = [
    {
      role: 'TUTOR',
      title: 'Registrar tutor',
      description: 'Da de alta a un tutor humano para que pueda impartir sesiones a los estudiantes.',
    },
    {
      role: 'ASESOR_ACADEMICO',
      title: 'Registrar asesor académico',
      description: 'Da de alta a un asesor académico para el seguimiento de la trayectoria de los estudiantes.',
    },
  ];
  protected readonly activeRole = signal<StaffRole>('TUTOR');
  protected readonly activeTab = computed(() => this.tabs.find((t) => t.role === this.activeRole()) ?? this.tabs[0]);

  protected readonly busy = signal(false);
  protected readonly success = signal('');
  protected readonly error = signal('');

  protected readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required, notBlank, Validators.maxLength(120)] }),
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(EMAIL_PATTERN), Validators.maxLength(254)],
    }),
  });

  protected selectTab(role: StaffRole): void {
    if (this.busy() || role === this.activeRole()) return;
    this.activeRole.set(role);
    this.form.reset();
    this.clearMessages();
  }

  protected clearMessages(): void {
    this.success.set('');
    this.error.set('');
  }

  protected showError(control: 'name' | 'email'): boolean {
    const c = this.form.controls[control];
    return c.invalid && (c.touched || c.dirty);
  }

  protected submit(): void {
    this.clearMessages();
    this.form.markAllAsTouched();
    if (this.form.invalid || this.busy()) return;

    const role = this.activeRole();
    const request: CreateStaffUserRequest = {
      name: this.form.controls.name.value.trim(),
      email: this.form.controls.email.value.trim().toLowerCase(),
    };
    const call$ =
      role === 'TUTOR' ? this.provisioning.createTutor(request) : this.provisioning.createAdvisor(request);

    this.busy.set(true);
    this.form.disable();
    call$
      .pipe(
        finalize(() => {
          this.busy.set(false);
          this.form.enable();
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (created) => {
          const name = created?.name || request.name;
          const email = created?.email || request.email;
          this.success.set(
            `${ROLE_LABEL[role]} registrado: ${name} (${email}). Ya puede iniciar sesión con ese correo.`,
          );
          this.form.reset();
        },
        error: (err: unknown) => this.error.set(this.describeError(err)),
      });
  }

  protected logout(): void {
    this.auth.logout();
  }

  private describeError(err: unknown): string {
    if (!(err instanceof HttpErrorResponse)) return 'Ocurrió un error inesperado. Inténtalo de nuevo.';
    switch (err.status) {
      case 0:
        return 'No se pudo conectar con el servidor. Es posible que el backend aún no esté disponible; inténtalo más tarde.';
      case 400:
        return 'El servidor rechazó los datos. Revisa el nombre y el correo e inténtalo de nuevo.';
      case 401:
        return 'Tu sesión expiró o no es válida. Cierra sesión y vuelve a iniciarla.';
      case 403:
        return 'No tienes permisos para registrar personal. Se requiere el rol de administrador.';
      case 404:
      case 501:
      case 502:
      case 503:
      case 504:
        return 'El servicio de registro aún no está disponible en el backend. Inténtalo más tarde.';
      case 409:
        return 'Ya existe un usuario registrado con ese correo.';
      default:
        return `No se pudo completar el registro (error ${err.status}). Inténtalo de nuevo.`;
    }
  }
}
