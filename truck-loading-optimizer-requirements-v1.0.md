# Truck Loading Optimizer

## Product requirements and implementation backlog

**Document status:** Updated requirements baseline (prototype decisions incorporated)\
**Version:** 1.0\
**Date:** 2026-12-16\
**Product type:** Browser-based truck, van and cargo loading planner

------------------------------------------------------------------------

## Requirements precedence

Section 10 records the confirmed LoadPilot v15 prototype behavior and supersedes any conflicting aspirational requirement in the earlier kickstart sections. The earlier sections remain as longer-term product direction and backlog, not a claim that those features are currently implemented.

## 1. Product vision

Build a browser-based application that turns a shipment list into one or
more physically plausible, unloading-aware vehicle loading plans.

The application must:

1.  Accept mixed cargo: cartons/boxes, pallets and irregular freight.
2.  Recommend suitable vehicles from a catalogue covering common EU
    vans, rigid trucks, tractor-trailers and trailers.
3.  Prefer fitting the complete shipment into one vehicle.
4.  If one vehicle is not feasible, recommend a practical split across
    multiple vehicles.
5.  Optimize cargo orientation and placement while respecting geometry,
    payload, stacking, access and unloading constraints.
6.  Present the result in an interactive 3D viewer and provide
    operational loading instructions.

The optimizer must distinguish between: - **Feasible:** a valid plan was
found. - **Infeasible:** impossibility was established for the evaluated
search space/model. - **No solution found:** the configured search did
not find a plan; this is not proof that no plan exists. - **Partially
feasible:** only a subset of cargo was placed, with every omitted item
explained.

The application is a planning aid. It must not claim legal
roadworthiness or certify a vehicle/load combination. Users must verify
vehicle-specific data, road restrictions, securing requirements and
applicable regulations.

## 2. Confirmed product decisions

  ---------------------------------------------------------------------
  Topic                              Decision
  ---------------------------------- ----------------------------------
  Cargo scope                        All cargo categories; phased
                                     implementation

  Vehicle scope                      All common EU vehicle classes

  Primary objective                  Fit the entire shipment in one
                                     vehicle if possible

  Secondary objective                Select the smallest / most
                                     economical suitable vehicle

  Fallback                           Recommend a split across multiple
                                     vehicles

  Packing                            Automatic orientation and
                                     placement

  Priority semantics                 Unloading / delivery order

  Optimization                       Joint vehicle recommendation and
                                     load optimization

  Visualization                      Interactive 3D

  Manual control                     Move, rotate, lock and re-optimize
                                     cargo

  Vehicle access                     Rear, side, left, right and top
                                     access where applicable
  ---------------------------------------------------------------------

### 2.1 Optimization objective hierarchy

Use a lexicographic objective rather than one opaque weighted score:

1.  Place all shipment items.
2.  Minimize number of vehicles.
3.  Prefer one vehicle over any multi-vehicle solution.
4.  Among equal vehicle counts, minimize configurable transport cost
    when cost data exists.
5.  Otherwise minimize unused capacity / wasted volume and floor area.
6.  Respect unloading sequence and access.
7.  Minimize handling complexity and awkward placements.
8.  Enforce the configured vehicle payload limit. Axle-load and centre-of-gravity optimization are explicitly out of scope for the current product baseline.

The UI must explain the selected plan and its trade-offs. Do not rank
plans by volume utilization alone: weight, access, axle loading and
unloading feasibility can be more important.

### 2.2 Split planning

When a one-vehicle solution is not found: - Try candidate combinations
of vehicle types and quantities. - Distribute cargo across the selected
spaces jointly, not by optimizing each vehicle independently. - Keep
delivery groups and handling constraints intact where possible. - Show
which items are assigned to each vehicle. - Show unused/unassigned items
if no complete multi-vehicle plan is found. - Explain why the
single-vehicle options failed: dimensions, payload, axle limit, access,
stacking or search timeout. - Allow users to pin a cargo item or group
to a particular vehicle and re-run the remaining optimization.

## 3. Users and primary workflow

### 3.1 Intended users

-   Transport planners and dispatchers.
-   Freight forwarders.
-   Warehouse and loading teams.
-   Manufacturers shipping their products.
-   Small fleet operators.

### 3.2 Main workflow

1.  Create a shipment.
2.  Add cargo manually, duplicate cargo lines or import a spreadsheet.
3.  Define delivery stops and unloading priority.
4.  Review cargo constraints and validate incomplete or inconsistent
    data.
5.  Start vehicle recommendation and optimization.
6.  Review single-vehicle candidates first.
7.  If required, review multi-vehicle alternatives.
8.  Open a candidate in the 3D viewer.
9.  Manually adjust, lock placements or request re-optimization.
10. Review payload-limit validation, loading sequence and operational warnings.
11. Save, share or export the plan.

## 4. Functional requirements

Priority definitions: - **P0:** required for a useful MVP. - **P1:**
important follow-up. - **P2:** later enhancement.

### 4.1 Shipment and cargo editor

  -----------------------------------------------------------------------
  ID               Priority         Requirement      Acceptance criteria
  ---------------- ---------------- ---------------- --------------------
  SHP-001          P0               Create and edit  User can create,
                                    shipments        rename, save and
                                                     reopen a shipment.

  SHP-002          P0               Add cargo line   Cargo has optional name,
                                                     type, quantity,
                                                     dimensions and unit
                                                     weight.

  SHP-003          P0               Dimension and    Reject zero/negative
                                    weight           dimensions and
                                    validation       invalid weights;
                                                     show field-level
                                                     errors.

  SHP-004          P0               Quantity         A cargo line can
                                    handling         represent multiple
                                                     identical units;
                                                     optimizer expands
                                                     units internally or
                                                     handles quantity
                                                     safely.

  SHP-005          P0               Rotation rules   Support allowed
                                                     orientations:
                                                     upright-only,
                                                     selected rotations,
                                                     or all orthogonal
                                                     rotations.

  SHP-006          P0               Stackability     Support
                                                     non-stackable,
                                                     stackable, maximum
                                                     stack height and
                                                     maximum supported
                                                     load.

  SHP-007          P0               Unloading        Cargo can be
                                    priority         assigned a
                                                     stop/delivery
                                                     sequence.

  SHP-008          P0               Fragility /      Cargo can prohibit
                                    support rules    cargo above it or
                                                     specify allowed
                                                     support surfaces.

  SHP-009          P1               Cargo categories Support cuboids,
                                                     palletized goods,
                                                     cylinders and
                                                     configurable
                                                     irregular cargo.

  SHP-010          P1               Cargo presets    Save reusable cargo
                                                     definitions and add
                                                     them to shipments.

  SHP-011          P1               Spreadsheet      Import CSV/XLSX with
                                    import           column mapping,
                                                     preview and
                                                     row-level
                                                     validation.

  SHP-012          P1               Bulk editing     Edit dimensions,
                                                     weight, quantity,
                                                     stop and constraints
                                                     for multiple lines.

  SHP-013          P1               Item identifiers Support SKU,
                                                     barcode/reference,
                                                     customer,
                                                     destination and
                                                     notes.

  SHP-014          P2               Images and       Attach images and
                                    handling labels  labels such as
                                                     fragile, keep dry or
                                                     this side up.
  -----------------------------------------------------------------------

**Cargo data fields** - `id`, `shipmentId`, `name`, `cargoType` -
`lengthMm`, `widthMm`, `heightMm` - `unitWeightKg`, `quantity` -
`allowedOrientations` - `isStackable`, `maxStackHeight`,
`maxSupportedWeightKg` - `deliveryStopId` / `unloadSequence` -
`fragile`, `requiresUpright`, `canOverhang` - `supportRequirements`,
`handlingNotes` - Optional `sku`, `customerReference`, `color`

Store canonical dimensions in millimetres and mass in kilograms. Convert
only at the UI boundary.

### 4.2 Cargo geometry

  -----------------------------------------------------------------------
  ID                Priority          Requirement       Acceptance
                                                        criteria
  ----------------- ----------------- ----------------- -----------------
  GEO-001           P0                Rectangular cargo Correct
                                                        collision-free
                                                        packing of
                                                        cuboids.

  GEO-002           P0                Orthogonal        Generate only
                                      rotations         allowed 90-degree
                                                        orientations;
                                                        orientation is
                                                        visible in the
                                                        plan.

  GEO-003           P0                Vehicle boundary  No item may
                                      checks            exceed usable
                                                        internal
                                                        dimensions or
                                                        intersect vehicle
                                                        geometry.

  GEO-004           P0                Collision         No two cargo
                                      detection         volumes overlap.

  GEO-005           P0                Support           Every stacked
                                      validation        item has valid
                                                        support according
                                                        to configured
                                                        rules.

  GEO-006           P1                Pallet geometry   Pallet footprint
                                                        and
                                                        cargo-on-pallet
                                                        constraints are
                                                        supported.

  GEO-007           P1                Cylinders and     Support
                                      pipes             cylinder/barrel
                                                        primitives with
                                                        orientation and
                                                        rolling
                                                        constraints.

  GEO-008           P2                Arbitrary         Support
                                      irregular shapes  mesh-based
                                                        collision and
                                                        placement,
                                                        subject to
                                                        performance
                                                        limits.
  -----------------------------------------------------------------------

For the MVP, "all cargo" means an extensible cargo model, not that every
arbitrary shape must be solved in the first release. Start with cuboids
and palletized cuboids; add cylinders/pipes next; arbitrary meshes are a
later phase.

### 4.3 Vehicle catalogue

  -----------------------------------------------------------------------------
  ID             Priority       Requirement          Acceptance criteria
  -------------- -------------- -------------------- --------------------------
  VEH-001        P0             Vehicle profiles     Store internal usable
                                                     cargo length, width,
                                                     height and payload.

  VEH-002        P0             Vehicle classes      Support vans, rigid
                                                     trucks, tractor units,
                                                     semi-trailers and
                                                     trailers.

  VEH-003        P0             Custom vehicle       User can define a custom
                                                     cargo space and payload
                                                     limit.

  VEH-004        P0             Loading access       Store
                                                     rear/side/left/right/top
                                                     access and opening
                                                     dimensions.

  VEH-005        P0             Vehicle matching     Exclude vehicles that fail
                                                     hard dimensional or
                                                     payload limits.

  VEH-006        P1             Manufacturer/model   Store make, model, body,
                                variants             wheelbase, roof/body
                                                     variant and model year
                                                     where known.

  VEH-007        P1             Axle configuration   Store axle count, axle
                                                     positions, limits and tare
                                                     loads.

  VEH-008        P1             Geometry             Model wheel arches,
                                obstructions         bulkheads, refrigeration
                                                     units and other
                                                     intrusions.

  VEH-009        P1             Floor limits         Store maximum floor load
                                                     and, where available,
                                                     local floor point-load
                                                     limits.

  VEH-010        P1             Vehicle availability Support fleet quantity and
                                                     unavailable/reserved
                                                     vehicles.

  VEH-011        P2             Vehicle cost         Store fixed and
                                                     distance-related cost
                                                     inputs for economic
                                                     ranking.

  VEH-012        P2             Vehicle source       Store source URL/document,
                                metadata             verification date, region
                                                     and confidence.
  -----------------------------------------------------------------------------

**Vehicle data fields** - Identity: `id`, `name`, `class`,
`manufacturer`, `model`, `variant`, `year` - Cargo space:
`internalLengthMm`, `internalWidthMm`, `internalHeightMm` - Weight:
`grossVehicleWeightKg`, `tareWeightKg`, `maxPayloadKg` - Access:
`loadingModes`, `rearDoorWidthMm`, `rearDoorHeightMm`, side opening
dimensions - Axles: axle count, positions, tare distribution and maximum
permitted axle loads - Geometry: obstruction volumes and cargo-space
partitions - Floor: floor load and local point-load limits - Provenance:
source, source URL, last verified, confidence and notes

**Data quality rule:** Do not publish a generic class dimension as if it
were a certified vehicle specification. Vehicle dimensions and payload
vary by manufacturer, model, body conversion, wheelbase, roof and
equipment. Profiles must distinguish manufacturer data from illustrative
defaults and user-entered values.

### 4.4 Vehicle constraints and compliance checks

  ---------------------------------------------------------------------------
  ID              Priority        Requirement         Acceptance criteria
  --------------- --------------- ------------------- -----------------------
  CON-001         P0              Internal dimensions Cargo fits inside
                                                      usable vehicle
                                                      envelope.

  CON-002         P0              Payload             Sum of cargo weights
                                                      does not exceed
                                                      payload.

  CON-003         P0              Gross weight        Tare plus cargo does
                                                      not exceed configured
                                                      gross limit.

  CON-004         P0              Loading opening     Cargo can physically
                                                      pass through the
                                                      selected opening and
                                                      follow a feasible
                                                      insertion path.

  CON-005         P0              Loading direction   Respect rear/side/top
                                                      access and configured
                                                      access restrictions.

  CON-006         P0              Stack constraints   Enforce stackability,
                                                      height and
                                                      supported-weight
                                                      limits.

  CON-007         P1              Axle loads          Estimate axle loads
                                                      from cargo positions
                                                      and vehicle axle model.

  CON-008         P1              Left/right balance  Evaluate transverse
                                                      load distribution
                                                      against configured
                                                      limits.

  CON-009         P1              Floor loading       Enforce floor and local
                                                      point-load limits where
                                                      data is available.

  CON-010         P1              Multi-stop access   Later-stop cargo must
                                                      not block earlier-stop
                                                      cargo when unloading
                                                      rules require access.

  CON-011         P2              Road/jurisdiction   Allow
                                  limits              jurisdiction-specific
                                                      gross, axle and
                                                      dimension limits to be
                                                      configured and
                                                      versioned.
  ---------------------------------------------------------------------------

The app must clearly label checks as **passed**, **failed**, **not
configured** or **estimated**. Missing axle or road-limit data must
never be treated as a pass.

### 4.5 Loading and unloading sequence

  ----------------------------------------------------------------------
  ID               Priority         Requirement      Acceptance criteria
  ---------------- ---------------- ---------------- -------------------
  SEQ-001          P0               Delivery stops   Each cargo unit can
                                                     be assigned to a
                                                     delivery stop.

  SEQ-002          P0               Unloading        Cargo for an
                                    accessibility    earlier stop is
                                                     accessible without
                                                     moving cargo
                                                     assigned to later
                                                     stops, subject to
                                                     selected access
                                                     doors.

  SEQ-003          P0               Reverse loading  Generate a
                                    sequence         practical loading
                                                     sequence that
                                                     accounts for
                                                     unloading order.

  SEQ-004          P1               Loading steps    Show each
                                                     placement/removal
                                                     step in sequence.

  SEQ-005          P1               Multiple access  Allow a plan to use
                                    sides            more than one
                                                     access side where
                                                     vehicle
                                                     configuration
                                                     supports it.

  SEQ-006          P2               Multi-pick /     Support more
                                    route            detailed pickup and
                                    constraints      delivery route
                                                     workflows.
  ----------------------------------------------------------------------

For a rear-loaded vehicle, cargo for the first delivery will generally
need to be closest to the rear opening and therefore loaded later. The
solver must model access and blocking explicitly rather than assuming a
simple priority sort always works.

### 4.6 Optimization engine

  --------------------------------------------------------------------------------
  ID            Priority      Requirement      Acceptance criteria
  ------------- ------------- ---------------- -----------------------------------
  OPT-001       P0            Single-vehicle   Evaluate eligible vehicles for a
                              search           complete shipment plan.

  OPT-002       P0            Placement        Return collision-free,
                              algorithm        boundary-valid placements for
                                               supported cargo.

  OPT-003       P0            Orientation      Try allowed orientations for each
                              search           item.

  OPT-004       P0            Hard constraints Never return a plan marked valid if
                                               a configured hard constraint is
                                               violated.

  OPT-005       P0            Candidate        Rank complete single-vehicle
                              ranking          solutions by configured objective
                                               hierarchy.

  OPT-006       P0            Multi-vehicle    If no single-vehicle plan is found,
                              fallback         search combinations of multiple
                                               vehicles.

  OPT-007       P0            Joint            Optimize item allocation across all
                              distribution     selected vehicles, not one vehicle
                                               at a time.

  OPT-008       P0            Unassigned cargo Report every unplaced item and the
                                               known reason.

  OPT-009       P0            Solver status    Distinguish feasible, infeasible,
                                               partial and
                                               search-timeout/no-solution-found.

  OPT-010       P1            Multiple         Return several meaningfully
                              candidate plans  different valid alternatives.

  OPT-011       P1            Manual locks     Preserve user-locked items during
                                               re-optimization.

  OPT-012       P1            Partial shipment Allow a user to prioritize
                                               mandatory items when full shipment
                                               fit is impossible.

  OPT-013       P1            Explainability   Provide reasons for vehicle
                                               rejection and placement failure.

  OPT-014       P1            Search limits    Support time budgets, cancellation
                                               and progress reporting.

  OPT-015       P2            Cost             Rank plans using configured vehicle
                              optimization     and trip costs.

  OPT-016       P2            Advanced solver  Evaluate metaheuristics or
                                               constraint programming for
                                               difficult multi-vehicle cases.
  --------------------------------------------------------------------------------

**Recommended algorithm approach** - Begin with a deterministic 3D
orthogonal bin-packing heuristic. - Use candidate placement points such
as extreme points / maximal spaces. - Order items using several
strategies: largest footprint, largest volume, heaviest first, delivery
group and constrained-first. - Run multiple deterministic
seeds/strategies within a configurable time budget. - Validate each
candidate independently after packing. - For multi-vehicle allocation,
combine assignment and packing search; use bounded branch-and-bound,
beam search or another measured approach. - Keep the solver behind a
stable interface so its implementation can be replaced without changing
the UI or domain model.

Avoid promising a globally optimal solution unless the solver can prove
optimality. Display the algorithm status and search duration.

### 4.7 Results and vehicle recommendations

  -----------------------------------------------------------------------
  ID                Priority          Requirement       Acceptance
                                                        criteria
  ----------------- ----------------- ----------------- -----------------
  RES-001           P0                Single-vehicle    Show all feasible
                                      results           one-vehicle
                                                        candidates before
                                                        split plans.

  RES-002           P0                Vehicle           Compare internal
                                      comparison        dimensions,
                                                        payload, used
                                                        volume, floor
                                                        area and
                                                        remaining
                                                        capacity.

  RES-003           P0                Multi-vehicle     Show vehicle
                                      recommendation    count, type,
                                                        assigned cargo
                                                        and per-vehicle
                                                        utilization.

  RES-004           P0                Failure reasons   Explain why a
                                                        vehicle was
                                                        rejected or why
                                                        no plan was
                                                        found.

  RES-005           P0                Utilization       Display volume,
                                      metrics           floor area,
                                                        payload and
                                                        dimensional
                                                        utilization
                                                        separately.

  RES-006           P1                Alternative plans Compare plans
                                                        with different
                                                        vehicle
                                                        combinations and
                                                        arrangements.

  RES-007           P1                Plan warnings     Show unverified
                                                        data, estimated
                                                        checks and
                                                        operational
                                                        warnings.

  RES-008           P2                Cost estimate     Compare estimated
                                                        transport cost
                                                        when cost inputs
                                                        are supplied.
  -----------------------------------------------------------------------

### 4.8 3D visualization and manual editing

  ----------------------------------------------------------------------
  ID               Priority         Requirement        Acceptance
                                                       criteria
  ---------------- ---------------- ------------------ -----------------
  VIS-001          P0               3D vehicle view    Render vehicle
                                                       cargo space and
                                                       placed cargo.

  VIS-002          P0               Camera controls    Orbit, pan, zoom,
                                                       reset and
                                                       predefined views.

  VIS-003          P0               Cargo selection    Select a box and
                                                       inspect its
                                                       dimensions,
                                                       weight, stop and
                                                       constraints.

  VIS-004          P0               Color coding       Distinguish cargo
                                                       lines or delivery
                                                       stops with a
                                                       legend.

  VIS-005          P0               Vehicle switching  Switch between
                                                       candidate
                                                       vehicles and
                                                       multi-vehicle
                                                       spaces.

  VIS-006          P1               Manual drag        Move selected
                                                       cargo with
                                                       snapping and
                                                       collision
                                                       feedback.

  VIS-007          P1               Manual rotation    Rotate selected
                                                       cargo through
                                                       allowed
                                                       orientations.

  VIS-008          P1               Placement lock     Lock a placement
                                                       and re-optimize
                                                       remaining cargo.

  VIS-009          P1               Layer/visibility   Hide cargo, show
                                    controls           transparent
                                                       vehicle walls and
                                                       inspect layers.

  VIS-010          P1               Loading animation  Animate cargo
                                                       placement in
                                                       loading order.

  VIS-011          P1               2D views           Provide top,
                                                       side, front and
                                                       rear projections.

  VIS-012          P2               Measurement tools  Measure
                                                       clearances and
                                                       remaining spaces.
  ----------------------------------------------------------------------

The 3D scene is a visualization of the solver's domain coordinates.
Three.js objects must not become the source of truth for placement or
collision rules.

### 4.9 Import, export and persistence

  -----------------------------------------------------------------------
  ID                Priority          Requirement       Acceptance
                                                        criteria
  ----------------- ----------------- ----------------- -----------------
  IO-001            P0                Local project     Shipment and
                                      state             generated plan
                                                        survive refresh
                                                        in the MVP
                                                        prototype or are
                                                        persisted by the
                                                        application
                                                        backend.

  IO-002            P1                CSV/XLSX import   Import with
                                                        preview, mapping
                                                        and validation.

  IO-003            P1                PDF report        Export vehicle
                                                        details, cargo
                                                        list, diagrams,
                                                        warnings and
                                                        loading sequence.

  IO-004            P1                CSV/XLSX export   Export cargo
                                                        allocation and
                                                        placement
                                                        coordinates.

  IO-005            P1                Shareable plan    Generate a
                                                        read-only share
                                                        link with
                                                        controlled
                                                        access.

  IO-006            P2                User accounts     Save projects and
                                                        reusable
                                                        catalogues per
                                                        user/team.

  IO-007            P2                Audit history     Record manual
                                                        edits and
                                                        optimization
                                                        runs.
  -----------------------------------------------------------------------

## 5. User interface requirements

### 5.1 Primary screen and interaction model

The primary screen should be optimized for fast quote preparation, not
for configuring a complex logistics project.

Suggested flow: - Cargo entry grid: optional description, quantity, length,
width, height, weight and relevant handling constraints. - Constraints
area: access/loading type, delivery sequence, stackability, special
restrictions and optional notes. - Main action: **Find suitable
vehicle**. - Results: recommended vehicle first, then alternatives and
multi-vehicle split if needed. - 3D loading plan: available alongside or
immediately below the recommendation, not a mandatory separate setup
step.

The operator should be able to enter dimensions quickly using keyboard
navigation, duplicate rows and paste tabular data. The application
should highlight missing values that prevent a reliable recommendation.

### 5.2 Main application layout

Recommended desktop-first workspace:

-   **Left sidebar:** shipment cargo list, search, filters, add/import.
-   **Top bar:** shipment name, units, optimize action, save/export.
-   **Main canvas:** 3D vehicle and cargo visualization.
-   **Right panel:** selected cargo, vehicle details, constraints and
    warnings.
-   **Results drawer/panel:** recommended vehicles, split alternatives
    and utilization.

### 5.2 Primary screens

1.  Shipment editor.
2.  Vehicle recommendation results.
3.  3D loading workspace.
4.  Multi-vehicle split comparison.
5.  Vehicle catalogue editor.
6.  Cargo catalogue editor.
7.  Import mapping and validation.
8.  Export/report preview.

### 5.3 UX rules

-   Show units explicitly.
-   Keep cargo data and 3D visualization synchronized.
-   Make hard constraint failures visually distinct from warnings.
-   Never hide unassigned cargo.
-   Keep the one-vehicle solution visually separate from split
    alternatives.
-   Explain why a recommended vehicle is better than another.
-   Allow the user to inspect every item in the 3D scene.
-   Support keyboard-accessible controls and a non-3D tabular
    representation.

## 6. Suggested technical architecture

This is a proposed implementation direction, not a mandatory product
requirement.

### Frontend

-   Nuxt 4 + TypeScript.
-   Three.js for 3D rendering.
-   A dedicated Web Worker for CPU-intensive packing so the UI remains
    responsive.
-   Typed domain models shared between UI and solver.
-   State management for shipment editing, candidate plans and manual
    changes.

### Solver

-   Independent TypeScript module initially, with no dependency on Vue
    or Three.js.
-   Pure geometry and constraint-validation functions.
-   Stable input/output schema and versioned solver options.
-   Worker execution in the browser for the prototype.
-   Consider a backend solver service if workloads, collaboration or
    search time exceed browser limits.

### Backend and persistence (later production phase)

-   API for shipments, cargo catalogue, vehicle catalogue and saved
    plans.
-   Relational database for shipment and vehicle metadata.
-   Store solver version, options, status, duration and result for
    reproducibility.
-   Store vehicle data provenance and verification dates.

### Core module boundaries

-   `domain/cargo`
-   `domain/vehicle`
-   `geometry`
-   `constraints`
-   `packing`
-   `vehicle-recommendation`
-   `multi-vehicle-allocation`
-   `visualization`
-   `import-export`
-   `persistence`

### Suggested solver contract

Input: - Shipment cargo and constraints. - Candidate vehicle profiles
and available quantities. - Objective hierarchy and search budget. -
Optional pinned placements and vehicle assignments.

Output: - Solver status. - Candidate plans. - Vehicle assignments. -
Item positions and orientations. - Loading/unloading sequence. -
Utilization and weight metrics. - Validation results and warnings. -
Unassigned cargo and rejection explanations. - Solver version, duration
and search metadata.

## 7. Data model outline

Core entities:

-   `Shipment`
-   `DeliveryStop`
-   `CargoDefinition`
-   `CargoInstance`
-   `VehicleProfile`
-   `VehicleGeometry`
-   `VehicleAxle`
-   `VehicleAvailability`
-   `OptimizationRequest`
-   `OptimizationRun`
-   `CandidatePlan`
-   `VehicleAssignment`
-   `CargoPlacement`
-   `ConstraintViolation`
-   `DataSource`

Important modeling decisions: - Keep reusable cargo definitions separate
from shipment-specific cargo instances. - Keep generic vehicle classes
separate from exact vehicle profiles. - Store physical dimensions in
integer millimetres and weights in kilograms. - Store placements in
vehicle-local coordinates. - Store orientation as a discrete
orientation/rotation representation. - Keep the original shipment
immutable during optimization; plans reference it. - Store the source
and confidence of vehicle data.

## 8. Validation and testing strategy

### 8.1 Geometry tests

-   Every allowed cuboid orientation is generated correctly.
-   Rotated dimensions match the orientation.
-   Boundary contact is allowed; volumetric overlap is not.
-   No cargo intersects a modeled obstruction.
-   All cargo remains inside the usable loading volume.
-   Placement coordinates are stable across solver runs with the same
    seed.

### 8.2 Constraint tests

-   Payload and gross weight limits.
-   Stackability and maximum stack height.
-   Supported weight on lower items.
-   Upright-only and no-rotation rules.
-   Door opening and access path.
-   Delivery order and blocking.
-   Axle load calculations against known test cases.
-   Missing vehicle data results in "not configured", not "passed".

### 8.3 Optimization tests

-   A known one-vehicle fit is found.
-   A known non-fit by payload is rejected.
-   A known non-fit by dimensions is rejected.
-   A shipment that needs two vehicles is split.
-   A vehicle combination with fewer vehicles ranks higher when all
    higher-priority objectives are equal.
-   A locked item remains in place during re-optimization.
-   A timeout is reported as "no solution found", not "impossible".
-   Every returned plan passes an independent validator.

### 8.4 UX tests

-   Add/edit/delete cargo.
-   Import invalid and valid spreadsheets.
-   Select cargo in list and 3D scene.
-   Switch vehicle candidates.
-   Move/rotate/lock cargo.
-   Review multi-vehicle assignments.
-   Export a plan and verify the report.

## 9. Implementation backlog

### Epic 1 --- Domain model and shipment editor

  -----------------------------------------------------------------------
  Task              Priority          Description       Done when
  ----------------- ----------------- ----------------- -----------------
  TASK-001          P0                Define cargo,     Typed models and
                                      shipment and      validation rules
                                      delivery-stop     exist.
                                      types             

  TASK-002          P0                Define vehicle    Vehicle profiles
                                      and cargo-space   represent usable
                                      types             space, payload
                                                        and access.

  TASK-003          P0                Define placement  Positions and
                                      and orientation   rotations are
                                      model             independent of
                                                        Three.js.

  TASK-004          P0                Build shipment    User can add,
                                      editor UI         edit, duplicate
                                                        and delete cargo
                                                        lines.

  TASK-005          P0                Add quantity and  Quantities and
                                      unit handling     mm/kg conversions
                                                        are tested.

  TASK-006          P0                Add cargo         Rotation,
                                      constraints UI    stackability and
                                                        delivery stop can
                                                        be configured.

  TASK-007          P1                Add CSV/XLSX      Preview, mapping
                                      import            and validation
                                                        work.

  TASK-008          P1                Add reusable      Cargo definitions
                                      cargo catalogue   can be saved and
                                                        reused.
  -----------------------------------------------------------------------

### Epic 2 --- Vehicle catalogue

  ------------------------------------------------------------------------
  Task             Priority         Description          Done when
  ---------------- ---------------- -------------------- -----------------
  TASK-009         P0               Define vehicle       Dimensions,
                                    profile schema       payload and
                                                         access are
                                                         modeled.

  TASK-010         P0               Add custom vehicle   User can define
                                    editor               and save a custom
                                                         vehicle.

  TASK-011         P0               Seed initial generic Profiles are
                                    EU vehicle profiles  clearly labeled
                                                         as illustrative
                                                         unless verified.

  TASK-012         P1               Add                  Vehicle records
                                    manufacturer/model   can represent
                                    variants             exact
                                                         configurations.

  TASK-013         P1               Add obstructions and Vehicle geometry
                                    openings             can include door
                                                         openings and
                                                         intrusions.

  TASK-014         P1               Add axle             Axles, positions
                                    configuration        and limits can be
                                                         configured.

  TASK-015         P1               Add                  Each profile
                                    source/provenance    shows source,
                                    metadata             date and
                                                         confidence.
  ------------------------------------------------------------------------

### Epic 3 --- Geometry and validation engine

  -----------------------------------------------------------------------
  Task              Priority          Description       Done when
  ----------------- ----------------- ----------------- -----------------
  TASK-016          P0                Implement         Only allowed
                                      orientation       orientations are
                                      generator         generated.

  TASK-017          P0                Implement AABB    Overlaps are
                                      collision checks  detected
                                                        reliably.

  TASK-018          P0                Implement vehicle Out-of-bounds
                                      boundary checks   placements are
                                                        rejected.

  TASK-019          P0                Implement         Unsupported or
                                      support/stack     overloaded stacks
                                      checks            are rejected.

  TASK-020          P0                Implement         Invalid weight
                                      payload/gross     combinations are
                                      weight checks     rejected.

  TASK-021          P0                Build independent Every candidate
                                      plan validator    is validated
                                                        before display.

  TASK-022          P1                Implement         Placement is
                                      opening/access    checked against
                                      checks            loading openings
                                                        and access.

  TASK-023          P1                Implement axle    Known axle test
                                      load estimation   cases pass.

  TASK-024          P1                Implement floor   Configured floor
                                      load checks       limits are
                                                        enforced.
  -----------------------------------------------------------------------

### Epic 4 --- Single-vehicle packing

  ------------------------------------------------------------------------
  Task             Priority         Description       Done when
  ---------------- ---------------- ----------------- --------------------
  TASK-025         P0               Implement         Finds valid
                                    baseline 3D       arrangements for
                                    packing heuristic basic cuboid test
                                                      cases.

  TASK-026         P0               Add multiple item Solver tries
                                    ordering          constrained-first,
                                    strategies        volume and weight
                                                      orders.

  TASK-027         P0               Add search time   Search can be
                                    budget and        cancelled and
                                    cancellation      reports
                                                      duration/status.

  TASK-028         P0               Add candidate     Valid candidates
                                    scoring           follow the objective
                                                      hierarchy.

  TASK-029         P0               Add worker        Optimization does
                                    integration       not block the UI.

  TASK-030         P0               Add solver        User sees running,
                                    progress/status   complete, partial or
                                    UI                timed-out state.

  TASK-031         P1               Return multiple   Several distinct
                                    alternatives      valid plans can be
                                                      compared.

  TASK-032         P1               Add deterministic Results can be
                                    seed and run      reproduced for
                                    metadata          debugging.
  ------------------------------------------------------------------------

### Epic 5 --- Vehicle recommendation and multi-vehicle allocation

  -----------------------------------------------------------------------
  Task              Priority          Description       Done when
  ----------------- ----------------- ----------------- -----------------
  TASK-033          P0                Filter eligible   Hard dimension
                                      vehicles          and payload
                                                        failures are
                                                        explained.

  TASK-034          P0                Rank one-vehicle  Complete
                                      solutions         one-vehicle plans
                                                        appear first.

  TASK-035          P0                Build             Cargo can be
                                      multi-vehicle     allocated across
                                      assignment search more than one
                                                        vehicle.

  TASK-036          P0                Jointly optimize  Every selected
                                      vehicle           vehicle has a
                                      assignments and   validated plan.
                                      placements        

  TASK-037          P0                Minimize vehicle  Fewer vehicles
                                      count             rank higher when
                                                        feasible.

  TASK-038          P0                Show split        Each cargo item
                                      summary           is assigned to a
                                                        vehicle or shown
                                                        unassigned.

  TASK-039          P1                Support pinned    User can lock
                                      vehicle           cargo to a chosen
                                      assignments       vehicle.

  TASK-040          P1                Compare           User can compare
                                      alternatives      vehicle count,
                                                        utilization and
                                                        warnings.

  TASK-041          P2                Add               Plans can be
                                      transport-cost    ranked using
                                      objective         configured cost
                                                        inputs.
  -----------------------------------------------------------------------

### Epic 6 --- 3D workspace

  -----------------------------------------------------------------------
  Task              Priority          Description       Done when
  ----------------- ----------------- ----------------- -----------------
  TASK-042          P0                Build Three.js    Vehicle cargo
                                      vehicle scene     space is
                                                        rendered.

  TASK-043          P0                Render cargo      Each cargo unit
                                      placements        matches solver
                                                        coordinates and
                                                        orientation.

  TASK-044          P0                Add camera        Orbit, pan, zoom
                                      controls and      and reset work.
                                      standard views    

  TASK-045          P0                Add selection and Selecting cargo
                                      detail panel      reveals its data.

  TASK-046          P0                Add stop-based    Legend and cargo
                                      color coding      colors match
                                                        delivery stops.

  TASK-047          P1                Add manual        Edits are
                                      move/rotate       validated and
                                                        synchronized to
                                                        the plan.

  TASK-048          P1                Add placement     Locked items
                                      locks and         remain fixed.
                                      re-optimization   

  TASK-049          P1                Add loading       Items animate in
                                      sequence          the correct
                                      animation         loading order.

  TASK-050          P1                Add 2D            Top, side, front
                                      projections       and rear views
                                                        are available.
  -----------------------------------------------------------------------

### Epic 7 --- Reports and project management

  -----------------------------------------------------------------------
  Task              Priority          Description       Done when
  ----------------- ----------------- ----------------- -----------------
  TASK-051          P1                Save and reopen   Shipment and
                                      plans             selected
                                                        candidate are
                                                        restored.

  TASK-052          P1                Export placement  CSV/XLSX includes
                                      data              vehicle
                                                        assignment and
                                                        coordinates.

  TASK-053          P1                Generate PDF      Report includes
                                      loading report    diagrams,
                                                        sequence, cargo
                                                        and warnings.

  TASK-054          P1                Add shareable     Shared plan can
                                      read-only plan    be opened without
                                                        editing.

  TASK-055          P2                Add accounts and  Projects and
                                      teams             catalogues can be
                                                        shared by team.

  TASK-056          P2                Add plan history  Previous solver
                                                        runs and manual
                                                        edits can be
                                                        reviewed.
  -----------------------------------------------------------------------

## 10. MVP release definition

The first usable release should deliver a complete vertical slice, not a
large static catalogue.

### MVP must include

-   Shipment editor for rectangular cargo.
-   Quantity, weight, dimensions and allowed orthogonal rotations.
-   Basic stackability and unloading stop priority.
-   Custom vehicle profiles and a small set of clearly labeled example
    profiles.
-   Rear and side loading access metadata.
-   Single-vehicle 3D packing.
-   One-vehicle candidate ranking.
-   Multi-vehicle fallback with joint cargo allocation.
-   3D vehicle and cargo visualization.
-   Independent plan validation.
-   Clear explanation of unassigned cargo and failed constraints.

### Explicitly defer

-   Arbitrary mesh packing.
-   Full legal road compliance database.
-   Detailed axle-load certification.
-   Live fleet/telematics integration.
-   Route optimization and live transport pricing.
-   Multi-user collaboration and enterprise permissions.
-   AI-generated cargo extraction.

### MVP acceptance scenario

Given a shipment containing multiple cuboid cargo lines with dimensions,
weights, stackability and delivery stops: 1. The user can enter or
import the shipment. 2. The application evaluates the candidate vehicle
catalogue. 3. If a valid single-vehicle plan exists, it is shown first.
4. If no single-vehicle plan is found within the search budget, the
application searches for a multi-vehicle split. 5. Every returned plan
is independently validated. 6. The 3D viewer shows cargo in the correct
vehicle and position. 7. The user can inspect why alternatives were
rejected. 8. The user can see all unassigned cargo and all unverified
constraints.

## 11. Competitor benchmark and product implications

The initial competitor list supplied for this project: - Goodloading ---
https://www.goodloading.com/en/ - SmartLoad ---
https://smartload.pl/en - CargoLoader --- https://cargoloader.pl/ -
Loggy --- https://loggy.pl/en/ - EasyCargo ---
https://www.easycargo3d.com/en/ - TruckPacker ---
https://www.truckpacker.com/

Observed feature patterns from public product pages and documentation: -
3D loading visualization and automatic cargo placement are established
baseline capabilities. - Excel/CSV import, reusable cargo/vehicle
definitions, manual placement adjustment and PDF/report export are
common workflow features. - Loading sequence, priority groups, stacking
restrictions, axle load and multiple loading spaces are already present
in parts of the market. - Goodloading documents vehicle recommendations
and optimization across multiple loading spaces. - SmartLoad documents
multiple views, undo/restore, cargo grouping and axle-load controls. -
Loggy documents multi-space planning, Excel import and PDF reports. -
EasyCargo documents item constraints, priority groups, manual editing,
shareable plans and axle-load views. - Truck Packer is positioned around
3D loading of trucks, trailers and containers, including case inventory
workflows.

Product implication: Do not differentiate on 3D boxes alone. Focus on an
integrated decision workflow: 1. Select the best actual vehicle
configuration from a broad, traceable catalogue. 2. Prefer a complete
one-vehicle plan. 3. Produce an optimized multi-vehicle split when
required. 4. Validate loading/unloading access and constraints. 5.
Explain the trade-offs and provide actionable warehouse instructions.

The supplied competitor list does not itself specify features. The
observations above are based on publicly available competitor pages and
documentation; they should be treated as a benchmark, not as a complete
product audit.

## 12. Open product decisions

These are intentionally left configurable or for a later product
decision: 1. Should vehicle ranking optimize purchase/transport cost,
fleet availability, or only capacity initially? 2. Which EU countries
and road-weight regimes should be covered first? 3. Should unloading
priority be simple stop order or support multiple loading/unloading
points and route constraints? 4. Should manual 3D placement permit
temporarily invalid states, with warnings, or only valid placements? 5.
Which spreadsheet formats and customer templates are required first? 6.
Should the first release be local/browser-only or include accounts and
cloud persistence?

## 14. Recommended build order

1.  Domain models and shipment editor.
2.  Vehicle profile editor and initial example catalogue.
3.  Geometry primitives and independent validation.
4.  Basic single-vehicle packing algorithm.
5.  Vehicle filtering and ranking.
6.  Multi-vehicle assignment and packing.
7.  Three.js viewer connected to solver output.
8.  Manual adjustment, locking and re-optimization.
9.  Import/export and PDF loading instructions.
10. Axle/floor load enhancements and richer cargo geometries.

This order prioritizes a working optimization core before investing
heavily in visual polish.


------------------------------------------------------------------------

## 10. Current product baseline — LoadPilot prototype v15

This section records the product decisions made while iterating the
working HTML prototype through v15. Where this section conflicts with an
earlier aspirational requirement in sections 1–9, this section is the
source of truth for the current prototype. Items explicitly marked as
future scope are not implemented merely because they appear elsewhere in
the longer-term backlog.

### 10.1 Current operator workflow and screen

- The prototype is a browser-based, desktop-first single-page tool.
- The operator enters cargo manually and selects **Find suitable vehicle**
  to run the recommendation and packing process.
- Customer and request/RFQ number fields are not part of the current
  shipment-entry screen and must remain removed.
- Cargo rows are editable in the list. A permanent quick-entry row is
  displayed directly below the cargo list; it is not hidden behind an
  add dialog.
- Quick entry contains optional description, quantity, length, width,
  height and weight per item, plus an add button.
- Pressing Enter from a quick-entry field adds the cargo line. After
  adding, focus returns to the description field; description is cleared
  while the other values are retained to support repeated entry.
- Cargo description/name is optional. Empty descriptions are valid and
  the UI may display a neutral fallback label such as “Náklad”.
- Dimensions are entered in millimetres and unit weight in kilograms.
- Advanced requirements are collapsed/expandable and contain vehicle
  type selection and other optional optimization constraints.
- Vehicle type selection is a row of toggle buttons. All available
  vehicle types are selected by default; users may deselect types to
  restrict optimization. At least one type must remain selected.
- Theme options support System, Light and Dark. All form controls,
  including the permanent quick-entry area, must follow the active theme
  with readable foreground, background, border and placeholder contrast.

### 10.2 Cargo constraints and defaults

Current cargo fields and behavior:

| Field | Requirement / default |
|---|---|
| Description | Optional; not required for validation or optimization |
| Quantity | Required positive integer |
| Length, width, height | Required positive dimensions in mm |
| Unit weight | Required non-negative kg value |
| Unloading order | Selectable delivery/unloading stop; priority means unloading order |
| Stackability | Off by default; may be enabled per cargo line |
| Maximum stacked items | Advanced per-cargo option; limits the number of identical units in one vertical stack |
| Upright requirement | On by default; cargo retains its entered upright orientation unless rotation is explicitly allowed |
| Rotation | Explicit per-cargo permission; only allowed orthogonal orientations may be considered |

When stackability is disabled, the cargo cannot have another cargo item
placed on top of it. When enabled, the configured maximum stacked-item
count must be enforced. The solver must not infer that a cargo item is
stackable merely because its geometry permits stacking. Supported-weight
limits are a future refinement unless explicitly configured in the
current UI.

### 10.3 Current vehicle catalogue and confirmed profile values

The prototype currently uses these illustrative internal cargo-space
profiles. Dimensions are width × length × height, in metres:

| Vehicle type | Internal cargo space | Maximum payload |
|---|---:|---:|
| 8EP Dodávka | 2.0 × 4.2 × 2.2 m | 1,200 kg |
| 10EP Dodávka | 2.0 × 4.9 × 2.2 m | 1,200 kg |
| Sólo | 2.4 × 7.2 × 2.5 m | 12,000 kg |
| Kamion | 2.4 × 13.6 × 2.6 m | 24,000 kg |
| Souprava | 2 independent spaces, each 2.4 × 7.7 × 2.6 m | 24,000 kg combined |

For Souprava, the two cargo spaces are modeled independently (vehicle
and trailer). A cargo item must fit wholly inside one space; it cannot
span the gap between them. The 24,000 kg payload limit applies to the
combined load in both spaces, not separately to each space.

These are the values configured in the prototype, not certified
manufacturer specifications. Actual usable dimensions and payload must
be verified against the specific vehicle/body and fleet documentation
before operational use. The current vehicle-type toggle defaults to all
five profiles selected.

### 10.4 Current optimization behavior

The current optimization objective is deliberately narrower than the
original aspirational specification:

1. Place all cargo when a feasible arrangement is found.
2. Prefer a single vehicle; if no single-vehicle arrangement is found,
   attempt a split across multiple selected vehicles, subject to the
   configured maximum vehicle count.
3. Respect each loading space's internal length, width and height.
4. Respect cargo orientation/upright rules, explicit rotation
   permission, collision avoidance and stackability/max-stack limits.
5. Enforce total cargo weight against the selected vehicle's configured
   maximum payload.
6. Minimize occupied longitudinal length measured from the cabin/front
   of the loading space toward the rear loading doors.

**Weight handling:** Weight is used only for the aggregate vehicle
payload check. The current optimizer does not calculate or optimize
longitudinal/transverse weight distribution, centre of gravity, axle
loads or per-axle limits. No weight-balancing objective may influence
cargo placement. Results must not imply that axle loading or legal load
distribution has been validated.

**Packing direction:** The cabin/front wall is the origin for the
occupied-length objective. The optimizer should pack cargo as close to
the cabin as the other constraints permit and avoid leaving avoidable
longitudinal gaps at the front. Cargo placement should minimize the
furthest occupied longitudinal coordinate from the cabin, rather than
merely minimizing total free volume or maximizing volume utilization.

**Search result semantics:** A heuristic search that fails to find a
placement must report “no solution found” (or equivalent), not claim
mathematical infeasibility unless impossibility has actually been proven
for the evaluated model and search space. Unassigned cargo must remain
visible and be explained.

### 10.5 Ložné metery (LDM)

- LDM is calculated as the longitudinal length of occupied loading space
  measured from the cabin/front wall to the furthest cargo position in
  that loading space.
- The measurement is not the sum of cargo item lengths and is not the
  ratio of floor area used.
- Display LDM in the recommendation and relevant vehicle/split result
  summaries.
- For a vehicle with one loading space, LDM is the occupied front-to-back
  length in that space.
- For Souprava, calculate LDM independently for the vehicle space and
  trailer space, then add the two occupied lengths for the displayed
  total. Do not treat the physical gap between the two spaces as usable
  loading length.
- Display units consistently (metres, with a suitable decimal
  precision).

### 10.6 3D visualization behavior

- Render the full extent of the selected vehicle's loading space(s),
  including unused/empty portions, by default.
- The initial camera framing must fit the full vehicle/complete loading
  envelope in the viewport while using a relatively close view; do not
  zoom so far out that the vehicle appears unnecessarily small.
- The camera must be fitted dynamically to the loading-space bounds and
  viewport aspect ratio. Souprava must show both independent spaces.
- Preserve user orbit/rotation and zoom controls and predefined top, side
  and perspective views.
- The 3D scene is a view of solver placements, not the source of truth.
- If the results/viewer panel is initially hidden or resized, initialize
  or resize the renderer after it becomes visible so the 3D view remains
  functional.

### 10.7 Theme and visual behavior

- Support System, Light and Dark theme modes.
- System mode follows the operating-system color preference.
- Every input, button, quick-entry container, table/list row, advanced
  filter and result panel must use theme-aware styles.
- In Dark mode, the quick-entry panel must not retain a light/white
  background; text, labels, placeholders, borders and controls must
  remain legible.

### 10.8 Explicitly out of scope for the current prototype

The following capabilities are not implemented or must not be presented
as validated by the current prototype:

- Axle-load calculations and axle-load compliance.
- Centre-of-gravity or longitudinal/transverse weight-distribution
  calculations or optimization.
- Legal roadworthiness, vehicle certification, cargo securing or
  regulatory compliance validation.
- Verified manufacturer-specific vehicle profiles; current dimensions
  and payloads are configurable prototype assumptions supplied for the
  five vehicle types above.
- Guaranteed optimality: the current packing approach is heuristic and
  may fail to find a feasible arrangement that exists.
- Complete loading-path/access validation for every door, side and
  unloading sequence unless explicitly implemented and tested.
- Production persistence, multi-user collaboration, authentication,
  backend APIs and fleet integration.

### 10.9 Current prototype acceptance checklist

- [ ] Description can be blank; dimensions, quantity and unit weight are validated.
- [ ] Stackability is off by default and the advanced maximum stack count is enforced.
- [ ] Upright is on by default; rotation is only allowed when explicitly enabled.
- [ ] Quick-entry controls remain visible below the cargo list and Enter adds a line.
- [ ] All five vehicle types are selected by default; selected types constrain both single- and multi-vehicle search.
- [ ] Vehicle dimensions and payload match the catalogue table in section 10.3.
- [ ] Payload is checked as a total vehicle limit; no weight-distribution optimization is performed.
- [ ] Cargo is packed from the cabin toward the rear to minimize occupied longitudinal length.
- [ ] LDM is calculated and displayed using the definition in section 10.5.
- [ ] Souprava is represented as two independent 7.7 m loading spaces with one combined payload limit.
- [ ] The complete vehicle/loading-space extent is visible in the default 3D view.
- [ ] System, Light and Dark themes are consistent across the entire UI.
- [ ] Failed heuristic search is not reported as proof of infeasibility.

### 10.10 Change history

| Prototype version | Recorded product changes |
|---|---|
| v7 | Replaced generic vehicle catalogue with the five configured vehicle types; modeled Souprava as two independent spaces; payload initially unset. |
| v8 | Added cabin-first occupied-length objective, LDM display and selectable vehicle-type filters (all selected by default). |
| v9–v10 | Improved full-vehicle camera framing; changed Sólo length to 7.2 m. |
| v11 | Added payload limits: vans 1.2 t, Sólo 12 t, Kamion 24 t, Souprava 24 t combined; initially introduced weight-distribution logic. |
| v12 | Removed customer and request-number fields; added permanent keyboard-friendly quick-entry row; adjusted 3D camera closer. |
| v13 | Made cargo description optional; stacking off by default; upright on by default; added advanced maximum stack count; removed weight-distribution optimization and calculation, retaining aggregate payload validation only. |
| v14 | Moved the default 3D camera closer while retaining full-vehicle framing. |
| v15 | Corrected dark/system theme styling of the permanent quick-entry section and its controls. |

