import { TransportFleetRoutesService } from '../../services/transport/transportFleetRoutes.service.js';
import { TransportOpsFinanceService } from '../../services/transport/transportOpsFinance.service.js';
import { ApiResponse } from '../../utils/apiResponse.js';

export class TransportV2Controller {
  static async getReferenceOptions(req, res, next) {
    try {
      const data = await TransportFleetRoutesService.getReferenceOptions();
      return res.status(200).json(new ApiResponse(200, data, 'Transport metadata fetched.'));
    } catch (err) {
      next(err);
    }
  }

  static async getOverview(req, res, next) {
    try {
      const data = await TransportFleetRoutesService.getOverview(req.query);
      return res.status(200).json(new ApiResponse(200, data, 'Transport dashboard overview loaded.'));
    } catch (err) {
      next(err);
    }
  }

  static async getMyOverview(req, res, next) {
    try {
      const data = await TransportOpsFinanceService.getMyTransportOverview(req.user);
      return res.status(200).json(new ApiResponse(200, data, 'Personal transport view loaded.'));
    } catch (err) {
      next(err);
    }
  }

  static async saveVehicleCategory(req, res, next) {
    try {
      const data = await TransportFleetRoutesService.saveVehicleCategory(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Vehicle category saved.'));
    } catch (err) {
      next(err);
    }
  }

  static async listVehicles(req, res, next) {
    try {
      const data = await TransportFleetRoutesService.listVehicles(req.query);
      return res.status(200).json(new ApiResponse(200, data, 'Fleet vehicles fetched.'));
    } catch (err) {
      next(err);
    }
  }

  static async saveVehicle(req, res, next) {
    try {
      const data = await TransportFleetRoutesService.saveVehicle(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Vehicle saved cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async listVehicleDocuments(req, res, next) {
    try {
      const data = await TransportFleetRoutesService.listVehicleDocuments(req.query);
      return res.status(200).json(new ApiResponse(200, data, 'Vehicle documents & expiry alerts fetched.'));
    } catch (err) {
      next(err);
    }
  }

  static async uploadVehicleDocument(req, res, next) {
    try {
      const data = await TransportFleetRoutesService.uploadVehicleDocument(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Vehicle document uploaded (pending verification).'));
    } catch (err) {
      next(err);
    }
  }

  static async verifyVehicleDocument(req, res, next) {
    try {
      const data = await TransportFleetRoutesService.verifyVehicleDocument(req.params.docId, req.body, req.user?.id);
      return res.status(200).json(new ApiResponse(200, data, 'Vehicle document verification recorded.'));
    } catch (err) {
      next(err);
    }
  }

  static async listDrivers(req, res, next) {
    try {
      const data = await TransportFleetRoutesService.listDrivers();
      return res.status(200).json(new ApiResponse(200, data, 'Drivers fetched.'));
    } catch (err) {
      next(err);
    }
  }

  static async saveDriver(req, res, next) {
    try {
      const data = await TransportFleetRoutesService.saveDriver(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Driver saved cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async verifyDriver(req, res, next) {
    try {
      const data = await TransportFleetRoutesService.verifyDriver(req.params.driverId, req.body, req.user?.id);
      return res.status(200).json(new ApiResponse(200, data, 'Driver verification status updated.'));
    } catch (err) {
      next(err);
    }
  }

  static async listConductors(req, res, next) {
    try {
      const data = await TransportFleetRoutesService.listConductors();
      return res.status(200).json(new ApiResponse(200, data, 'Conductors & staff fetched.'));
    } catch (err) {
      next(err);
    }
  }

  static async saveConductor(req, res, next) {
    try {
      const data = await TransportFleetRoutesService.saveConductor(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Transport staff saved cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async listRoutes(req, res, next) {
    try {
      const data = await TransportFleetRoutesService.listRoutes();
      return res.status(200).json(new ApiResponse(200, data, 'Transport routes fetched.'));
    } catch (err) {
      next(err);
    }
  }

  static async saveRoute(req, res, next) {
    try {
      const data = await TransportFleetRoutesService.saveRoute(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Route saved cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async saveRouteStop(req, res, next) {
    try {
      const data = await TransportFleetRoutesService.saveRouteStop(req.params.routeId, req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Route stop saved cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async assignRouteVehicle(req, res, next) {
    try {
      const data = await TransportFleetRoutesService.assignVehicleAndStaffToRoute(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Vehicle & staff assigned to route cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async listFeeConfigs(req, res, next) {
    try {
      const data = await TransportOpsFinanceService.listFeeConfigs();
      return res.status(200).json(new ApiResponse(200, data, 'Transport fee configurations fetched.'));
    } catch (err) {
      next(err);
    }
  }

  static async saveFeeConfig(req, res, next) {
    try {
      const data = await TransportOpsFinanceService.saveFeeConfig(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Transport fee configuration saved cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async listApplications(req, res, next) {
    try {
      const data = await TransportOpsFinanceService.listApplications(req.query);
      return res.status(200).json(new ApiResponse(200, data, 'Transport applications fetched.'));
    } catch (err) {
      next(err);
    }
  }

  static async submitApplication(req, res, next) {
    try {
      const data = await TransportOpsFinanceService.submitApplication(req.body, req.user);
      return res.status(201).json(new ApiResponse(201, data, 'Transport application submitted.'));
    } catch (err) {
      next(err);
    }
  }

  static async reviewApplication(req, res, next) {
    try {
      const data = await TransportOpsFinanceService.reviewAndAssignApplication(req.params.appId, req.body, req.user?.id);
      return res.status(200).json(new ApiResponse(200, data, 'Application review & capacity/fee assignment processed cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async listStudentAssignments(req, res, next) {
    try {
      const data = await TransportOpsFinanceService.listStudentAssignments();
      return res.status(200).json(new ApiResponse(200, data, 'Student transport assignments fetched.'));
    } catch (err) {
      next(err);
    }
  }

  static async listFacultyAssignments(req, res, next) {
    try {
      const data = await TransportOpsFinanceService.listFacultyAssignments();
      return res.status(200).json(new ApiResponse(200, data, 'Faculty transport assignments fetched.'));
    } catch (err) {
      next(err);
    }
  }

  static async assignFacultyTransport(req, res, next) {
    try {
      const data = await TransportOpsFinanceService.assignFacultyTransport(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Faculty assigned to route cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async getTransportFeeLedger(req, res, next) {
    try {
      const data = await TransportOpsFinanceService.getTransportFeeLedger();
      return res.status(200).json(new ApiResponse(200, data, 'Transport fee ledger fetched from Fee Management.'));
    } catch (err) {
      next(err);
    }
  }

  static async listTrips(req, res, next) {
    try {
      const data = await TransportOpsFinanceService.listTrips(req.query);
      return res.status(200).json(new ApiResponse(200, data, 'Daily trips fetched.'));
    } catch (err) {
      next(err);
    }
  }

  static async createTrip(req, res, next) {
    try {
      const data = await TransportOpsFinanceService.createTrip(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Trip scheduled cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async updateTripStatus(req, res, next) {
    try {
      const data = await TransportOpsFinanceService.updateTripStatus(req.params.tripId, req.body, req.user?.id);
      return res.status(200).json(new ApiResponse(200, data, 'Trip updated cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async listAttendance(req, res, next) {
    try {
      const data = await TransportOpsFinanceService.listTransportAttendance(req.query);
      return res.status(200).json(new ApiResponse(200, data, 'Transport attendance records fetched.'));
    } catch (err) {
      next(err);
    }
  }

  static async recordAttendance(req, res, next) {
    try {
      const data = await TransportOpsFinanceService.recordTransportAttendance(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Transport boarding/drop recorded cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async listMaintenance(req, res, next) {
    try {
      const data = await TransportOpsFinanceService.listMaintenance();
      return res.status(200).json(new ApiResponse(200, data, 'Vehicle maintenance history fetched.'));
    } catch (err) {
      next(err);
    }
  }

  static async createMaintenance(req, res, next) {
    try {
      const data = await TransportOpsFinanceService.createMaintenance(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Vehicle maintenance logged.'));
    } catch (err) {
      next(err);
    }
  }

  static async decideMaintenance(req, res, next) {
    try {
      const data = await TransportOpsFinanceService.decideMaintenance(req.params.id, req.body, req.user?.id);
      return res.status(200).json(new ApiResponse(200, data, 'Maintenance status updated.'));
    } catch (err) {
      next(err);
    }
  }

  static async listFuelRecords(req, res, next) {
    try {
      const data = await TransportOpsFinanceService.listFuelRecords();
      return res.status(200).json(new ApiResponse(200, data, 'Fuel logs fetched.'));
    } catch (err) {
      next(err);
    }
  }

  static async recordFuelPurchase(req, res, next) {
    try {
      const data = await TransportOpsFinanceService.recordFuelPurchase(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Fuel log recorded cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async listVehicleExpenses(req, res, next) {
    try {
      const data = await TransportOpsFinanceService.listVehicleExpenses();
      return res.status(200).json(new ApiResponse(200, data, 'Vehicle expense links fetched.'));
    } catch (err) {
      next(err);
    }
  }

  static async createVehicleExpense(req, res, next) {
    try {
      const data = await TransportOpsFinanceService.createVehicleExpenseRequest(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Vehicle expense request submitted to Expense Management.'));
    } catch (err) {
      next(err);
    }
  }

  static async listComplaints(req, res, next) {
    try {
      const data = await TransportOpsFinanceService.listComplaints(req.user);
      return res.status(200).json(new ApiResponse(200, data, 'Transport complaints fetched.'));
    } catch (err) {
      next(err);
    }
  }

  static async submitComplaint(req, res, next) {
    try {
      const data = await TransportOpsFinanceService.submitComplaint(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Transport complaint submitted cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async resolveComplaint(req, res, next) {
    try {
      const data = await TransportOpsFinanceService.resolveComplaint(req.params.complaintId, req.body, req.user?.id);
      return res.status(200).json(new ApiResponse(200, data, 'Transport complaint updated.'));
    } catch (err) {
      next(err);
    }
  }

  static async updateSettings(req, res, next) {
    try {
      const data = await TransportFleetRoutesService.updateSettings(req.body, req.user?.id);
      return res.status(200).json(new ApiResponse(200, data, 'Transport settings saved.'));
    } catch (err) {
      next(err);
    }
  }

  static async listActivityLogs(req, res, next) {
    try {
      const data = await TransportFleetRoutesService.listActivityLogs();
      return res.status(200).json(new ApiResponse(200, data, 'Transport audit history fetched.'));
    } catch (err) {
      next(err);
    }
  }

  static async listPasses(req, res, next) {
    try {
      const data = await TransportOpsFinanceService.listPasses(req.query);
      return res.status(200).json(new ApiResponse(200, data, 'Bus passes fetched.'));
    } catch (err) {
      next(err);
    }
  }

  static async issuePass(req, res, next) {
    try {
      const data = await TransportOpsFinanceService.issuePass(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Digital bus pass issued cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async updatePassStatus(req, res, next) {
    try {
      const data = await TransportOpsFinanceService.updatePassStatus(req.params.passId, req.body.status, req.user?.id);
      return res.status(200).json(new ApiResponse(200, data, 'Bus pass status updated.'));
    } catch (err) {
      next(err);
    }
  }

  static async getGpsStatus(req, res, next) {
    try {
      const data = await TransportFleetRoutesService.getGpsStatus();
      return res.status(200).json(new ApiResponse(200, data, 'GPS integration status fetched.'));
    } catch (err) {
      next(err);
    }
  }

  static async saveGpsDevice(req, res, next) {
    try {
      const data = await TransportFleetRoutesService.saveGpsDevice(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'GPS hardware device registered.'));
    } catch (err) {
      next(err);
    }
  }

  static async recordGpsLocation(req, res, next) {
    try {
      const data = await TransportFleetRoutesService.recordGpsLocation(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'GPS telemetry recorded.'));
    } catch (err) {
      next(err);
    }
  }
}
