import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { InicioComponent } from './components/inicio/inicio.component';
import { AdminLoginComponent } from './components/admin/login/admin-login.component';
import { AdminPanelComponent } from './components/admin/panel/admin-panel.component';
import { adminGuard } from './services/admin.guard';

/**
 * /             → página pública con el cotizador (sin login).
 * /admin/login  → ingreso al panel administrativo.
 * /admin        → panel administrativo (requiere sesión).
 */
const routes: Routes = [
  { path: '', component: InicioComponent, title: 'Global Frío — Aire acondicionado | Instalación, mantenimiento y reparación' },
  { path: 'admin/login', component: AdminLoginComponent, title: 'Ingreso administrativo — Global Frío' },
  { path: 'admin', component: AdminPanelComponent, canActivate: [adminGuard], title: 'Panel administrativo — Global Frío' },
  { path: '**', redirectTo: '' }
];

@NgModule({
  // Los enlaces #servicios, #trabajos… los desplaza el navegador (respeta scroll-padding-top de styles.css).
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule]
})
export class AppRoutingModule {}
