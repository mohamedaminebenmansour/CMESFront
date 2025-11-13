import { Routes } from '@angular/router';
import { MaterialsListComponent } from './Features/material/materials-list/materials-list.component';
import { MaterialCreateComponent } from './Features/material/material-create/material-create.component';
import { MaterialDetailsComponent } from './Features/material/material-details/material-details.component';
import { MaterialUpdateComponent } from './Features/material/material-update/material-update.component';
import { BomHeadersListComponent } from './Features/Bom/bom-headers-list/bom-headers-list.component';
import { BomHeaderCreateComponent } from './Features/Bom/bom-header-create/bom-header-create.component';
import { BomHeaderDetailsComponent } from './Features/Bom/bom-header-details/bom-header-details.component';
import { BomHeaderUpdateComponent } from './Features/Bom/bom-header-update/bom-header-update.component';
import { BomComponentsListComponent } from './Features/Bom_Component/bom-components-list/bom-components-list.component';
import { BomComponentCreateComponent } from './Features/Bom_Component/bom-component-create/bom-component-create.component';
import { BomComponentDetailsComponent } from './Features/Bom_Component/bom-component-details/bom-component-details.component';
import { BomComponentUpdateComponent } from './Features/Bom_Component/bom-component-update/bom-component-update.component';
import { Component } from '@angular/core';
import { WorkCentersListComponent } from './Features/Work_Center/work-centers-list/work-centers-list.component';
import { WorkCenterCreateComponent } from './Features/Work_Center/work-center-create/work-center-create.component';
import { WorkCenterDetailsComponent } from './Features/Work_Center/work-center-details/work-center-details.component';
import { WorkCenterUpdateComponent } from './Features/Work_Center/work-center-update/work-center-update.component';
import { PlantCreateComponent } from './Features/Plant/plant-create/plant-create.component';
import { PlantDetailsComponent } from './Features/Plant/plant-details/plant-details.component';
import { PlantUpdateComponent } from './Features/Plant/plant-update/plant-update.component';
import { PlantsListComponent } from './Features/Plant/plants-list/plants-list.component';
import { RoutingCreateComponent } from './Features/Routing/routing-create/routing-create.component';
import { RoutingDetailsComponent } from './Features/Routing/routing-details/routing-details.component';
import { RoutingUpdateComponent } from './Features/Routing/routing-update/routing-update.component';
import { RoutingsListComponent } from './Features/Routing/routings-list/routings-list.component';
import { RoutingOperationsListComponent } from './Features/Routing_Operation/routing-operations-list/routing-operations-list.component';
import { RoutingOperationCreateComponent } from './Features/Routing_Operation/routing-operation-create/routing-operation-create.component';
import { RoutingOperationDetailsComponent } from './Features/Routing_Operation/routing-operation-details/routing-operation-details.component';
import { RoutingOperationUpdateComponent } from './Features/Routing_Operation/routing-operation-update/routing-operation-update.component';
import { ProcessesListComponent } from './Features/Process/processes-list/processes-list.component';
import { ProcessCreateComponent } from './Features/Process/process-create/process-create.component';
import { ProcessDetailsComponent } from './Features/Process/process-details/process-details.component';
import { ProcessUpdateComponent } from './Features/Process/process-update/process-update.component';
import { ProductionVersionsListComponent } from './Features/Production_Version/production-versions-list/production-versions-list.component';
import { ProductionVersionCreateComponent } from './Features/Production_Version/production-version-create/production-version-create.component';
import { ProductionVersionDetailsComponent } from './Features/Production_Version/production-version-details/production-version-details.component';
import { ProductionVersionUpdateComponent } from './Features/Production_Version/production-version-update/production-version-update.component';
import { ProductionOrdersListComponent } from './Features/Production_Order/production-orders-list/production-orders-list.component';
import { ProductionOrderDetailsComponent } from './Features/Production_Order/production-order-details/production-order-details.component';
import { ProductionOrderUpdateComponent } from './Features/Production_Order/production-order-update/production-order-update.component';
import { ProductionOrderCreateComponent } from './Features/Production_Order/production-order-create/production-order-create.component';
import { NotFoundComponent } from './shared/not-found/not-found.component';
import { ClassificationsListComponent } from './Features/Classification/classifications-list/classifications-list.component';
import { ClassificationCreateComponent } from './Features/Classification/classification-create/classification-create.component';
import { ClassificationDetailsComponent } from './Features/Classification/classification-details/classification-details.component';
import { ClassificationUpdateComponent } from './Features/Classification/classification-update/classification-update.component';
import { MaterialClassificationsListComponent } from './Features/Material_Classification/material-classifications-list/material-classifications-list.component';
import { MaterialClassificationCreateComponent } from './Features/Material_Classification/material-classification-create/material-classification-create.component';
import { MaterialClassificationDetailsComponent } from './Features/Material_Classification/material-classification-details/material-classification-details.component';
import { MaterialClassificationUpdateComponent } from './Features/Material_Classification/material-classification-update/material-classification-update.component';
import { CharacteristicsListComponent } from './Features/Characteristic/characteristics-list/characteristics-list.component';
import { CharacteristicCreateComponent } from './Features/Characteristic/characteristic-create/characteristic-create.component';
import { CharacteristicDetailsComponent } from './Features/Characteristic/characteristic-details/characteristic-details.component';
import { CharacteristicUpdateComponent } from './Features/Characteristic/characteristic-update/characteristic-update.component';
import { ClassificationCharacteristicListComponent } from './Features/Classification_Characteristic/classification-characteristics-list/classification-characteristics-list.component';
import { ClassificationCharacteristicCreateComponent } from './Features/Classification_Characteristic/classification-characteristic-create/classification-characteristic-create.component';
import { ClassificationCharacteristicDetailsComponent } from './Features/Classification_Characteristic/classification-characteristic-details/classification-characteristic-details.component';
import { ClassificationCharacteristicUpdateComponent } from './Features/Classification_Characteristic/classification-characteristic-update/classification-characteristic-update.component';
import { UsersListComponent } from './Features/Application_User/users/users.component';
import { SignUpComponent } from './Features/Authentication/sign-up/sign-up.component';
import { UserDetailsComponent } from './Features/Application_User/user-details/user-details.component';
import { UserUpdateComponent } from './Features/Application_User/user-update/user-update.component';
import { RolesComponent } from './Features/Authorization/roles/roles.component';
import { RoleCreateComponent } from './Features/Authorization/role-create/role-create.component';
import { RoleDetailsComponent } from './Features/Authorization/role-details/role-details.component';
import { RoleUpdateComponent } from './Features/Authorization/role-update/role-update.component';
import { SignInComponent } from './Features/Authentication/sign-in/sign-in.component';
import { HomeComponent } from './Features/Home_Landing_Pages/home/home.component';
import { LandingComponent } from './Features/Home_Landing_Pages/landing/landing.component';

export const routes: Routes = [
    {path: '', redirectTo: 'production-orders', pathMatch: 'full'},


    {path: 'materials', component: MaterialsListComponent},
    {path:'material/create', component: MaterialCreateComponent},

    {path: 'materials/:id', component: MaterialDetailsComponent},

 // EDIT officiel
  { path: 'material/edit/:id', component: MaterialUpdateComponent },

  // alias rétro-compat (ex: depuis le bouton "Update" existant)
  { path: 'edit-material/:id', redirectTo: 'material/edit/:id' },

{path:'delete-material/:id', component: MaterialDetailsComponent},


// Bomheader
{path: 'bom-headers', component: BomHeadersListComponent},
{path:'bom-headers/create', component: BomHeaderCreateComponent},
{path: 'bom-headers/:id', component: BomHeaderDetailsComponent},
{path: 'edit-bom-headers/:id', component: BomHeaderUpdateComponent}, 


// Bom Component
{path: 'bom-components', component: BomComponentsListComponent},
{path:'bom-components/create', component: BomComponentCreateComponent},
{path: 'bom-components/:id', component: BomComponentDetailsComponent},
{path: 'edit-bom-components/:id', component: BomComponentUpdateComponent}, 
    
//Work Center
{path: 'work-centers', component: WorkCentersListComponent},
{path: 'work-centers/create' , component:WorkCenterCreateComponent} ,
{path: 'work-centers/:id' , component:WorkCenterDetailsComponent} ,
{path: 'edit-work-centers/:id' , component:WorkCenterUpdateComponent} ,


// plant
{path:'plants', component: PlantsListComponent},
{path:'plants/create', component: PlantCreateComponent},
{path: 'plants/:id', component: PlantDetailsComponent},
{path: 'edit-plants/:id', component: PlantUpdateComponent},

// Routing
{path: 'routings', component: RoutingsListComponent},
{path: 'routings/create', component: RoutingCreateComponent},
{path: 'routings/:id', component: RoutingDetailsComponent},
{path: 'edit-routings/:id', component: RoutingUpdateComponent},

// Routing ops
{path: 'routing-operations', component: RoutingOperationsListComponent},
{path: 'routing-operation/create', component: RoutingOperationCreateComponent},
{path: 'routing-operation/:id', component: RoutingOperationDetailsComponent},
{path: 'edit-routing-operation/:id', component: RoutingOperationUpdateComponent},


// Process
{path: 'processes', component: ProcessesListComponent},
{path: 'process/create', component: ProcessCreateComponent},
{path: 'process/:id', component: ProcessDetailsComponent},
{path: 'edit-process/:id', component: ProcessUpdateComponent},


//Production version 

{path: 'production-versions', component: ProductionVersionsListComponent},
{path: 'production-version/create', component: ProductionVersionCreateComponent},
{path: 'production-version/:id', component: ProductionVersionDetailsComponent},
{path: 'edit-production-version/:id', component: ProductionVersionUpdateComponent},

//Production Order

{path: 'production-orders', component: ProductionOrdersListComponent},
{path: 'production-order/create', component: ProductionOrderCreateComponent},
{path: 'production-order/:id', component: ProductionOrderDetailsComponent},
{path: 'edit-production-order/:id', component:  ProductionOrderUpdateComponent},


//classification

{path: 'classifications', component: ClassificationsListComponent},
{path: 'classification/create', component: ClassificationCreateComponent},
{path: 'classification/:id', component: ClassificationDetailsComponent},
{path: 'edit-classification/:id', component:  ClassificationUpdateComponent},


//MaterialClassification
{path: 'material-classifications', component: MaterialClassificationsListComponent},
{path: 'material-classification/create', component: MaterialClassificationCreateComponent},
{path: 'material-classification/:id', component: MaterialClassificationDetailsComponent},
{path: 'edit-material-classification/:id', component: MaterialClassificationUpdateComponent},

//characteristic

{path: 'characteristics', component: CharacteristicsListComponent},
{path: 'characteristic/create', component: CharacteristicCreateComponent},
{path: 'characteristic/:id', component: CharacteristicDetailsComponent},
{path: 'edit-characteristic/:id', component:  CharacteristicUpdateComponent},

//classification characteristic
{path: 'classification-characteristics', component: ClassificationCharacteristicListComponent},
{path: 'classification-characteristic/create', component: ClassificationCharacteristicCreateComponent},
{path: 'classification-characteristic/:id', component: ClassificationCharacteristicDetailsComponent},
{path: 'edit-classification-characteristic/:id', component:  ClassificationCharacteristicUpdateComponent},

// Application User

{path: 'app-users', component: UsersListComponent},
{path: 'user/:id', component: UserDetailsComponent},
{path: 'edit-user/:id', component:  UserUpdateComponent},

// roles

{path: 'roles', component: RolesComponent},
{path: 'role/create', component: RoleCreateComponent},
{path: 'role/:id', component: RoleDetailsComponent},
{path: 'edit-role/:id', component:  RoleUpdateComponent},


//authorization claims 
  // Role → Claims
  {
    path: 'role/:id/claims',
    title: 'Manage Role Claims',
    loadComponent: () =>
      import('./Features/Authorization/role-claims/role-claims.component')
        .then(m => m.RoleClaimsComponent)
  },

  // (Optionnel) alias lisible
  { path: 'roles/:id/claims', redirectTo: 'role/:id/claims', pathMatch: 'full' },

  // User → Claims
  {
    path: 'user/:id/claims',
    title: 'Manage User Claims',
    loadComponent: () =>
      import('./Features/Authorization/user-claims-roles/user-claims-roles.component')
        .then(m => m.UserClaimsRolesComponent)
  },

  // (Optionnel) alias pluriel
  { path: 'users/:id/claims', redirectTo: 'user/:id/claims', pathMatch: 'full' },
  { path: 'user/:id/roles', loadComponent: () => import('./Features/Authorization/user-roles/user-roles.component').then(m => m.UserRolesComponent) },


  //authentication :
  {path: 'sign-up', component: SignUpComponent},
  {path: 'sign-in', component: SignInComponent}, 
  
  //Home & LandingPage
  {path: 'home', component: HomeComponent },
  {path: 'landing-page', component: LandingComponent },
  



// Not Found


 { path: '404', component: NotFoundComponent },
 { path: '**', redirectTo: '404' }    





];
