import { HostelInfraAllocService } from '../../services/hostel/hostelInfraAlloc.service.js';
import { HostelOpsMessSafetyService } from '../../services/hostel/hostelOpsMessSafety.service.js';
import { ApiResponse } from '../../utils/apiResponse.js';

export class HostelV2Controller {
  static async getReferenceOptions(req, res, next) {
    try {
      const data = await HostelInfraAllocService.getReferenceOptions(req.user);
      return res.status(200).json(new ApiResponse(200, data, 'Hostel reference options loaded.'));
    } catch (err) {
      next(err);
    }
  }

  static async getOverview(req, res, next) {
    try {
      const data = await HostelInfraAllocService.getOverview(req.user);
      return res.status(200).json(new ApiResponse(200, data, 'Hostel overview loaded cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async getMyOverview(req, res, next) {
    try {
      const data = await HostelOpsMessSafetyService.getMyHostelOverview(req.user);
      return res.status(200).json(new ApiResponse(200, data, 'Personal hostel dashboard loaded.'));
    } catch (err) {
      next(err);
    }
  }

  static async saveHostel(req, res, next) {
    try {
      const data = await HostelInfraAllocService.saveHostel(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Hostel building saved cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async saveBlock(req, res, next) {
    try {
      const data = await HostelInfraAllocService.saveBlock(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Hostel block saved cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async saveFloor(req, res, next) {
    try {
      const data = await HostelInfraAllocService.saveFloor(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Hostel floor saved cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async listRooms(req, res, next) {
    try {
      const data = await HostelInfraAllocService.listRooms(req.query, req.user);
      return res.status(200).json(new ApiResponse(200, data, 'Hostel rooms loaded.'));
    } catch (err) {
      next(err);
    }
  }

  static async saveRoom(req, res, next) {
    try {
      const data = await HostelInfraAllocService.saveRoom(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Hostel room & beds saved cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async listBeds(req, res, next) {
    try {
      const data = await HostelInfraAllocService.listBeds(req.query);
      return res.status(200).json(new ApiResponse(200, data, 'Hostel beds loaded.'));
    } catch (err) {
      next(err);
    }
  }

  static async saveBed(req, res, next) {
    try {
      const data = await HostelInfraAllocService.saveBed(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Bed saved cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async listFeeConfigs(req, res, next) {
    try {
      const data = await HostelInfraAllocService.listFeeConfigs();
      return res.status(200).json(new ApiResponse(200, data, 'Hostel fee configurations loaded.'));
    } catch (err) {
      next(err);
    }
  }

  static async saveFeeConfig(req, res, next) {
    try {
      const data = await HostelInfraAllocService.saveFeeConfig(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Hostel fee rule saved.'));
    } catch (err) {
      next(err);
    }
  }

  static async listApplications(req, res, next) {
    try {
      const data = await HostelInfraAllocService.listApplications(req.query, req.user);
      return res.status(200).json(new ApiResponse(200, data, 'Hostel applications fetched.'));
    } catch (err) {
      next(err);
    }
  }

  static async submitApplication(req, res, next) {
    try {
      const data = await HostelInfraAllocService.submitApplication(req.body, req.user);
      return res.status(201).json(new ApiResponse(201, data, 'Hostel application submitted cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async reviewApplication(req, res, next) {
    try {
      const data = await HostelInfraAllocService.reviewApplication(req.params.appId, req.body, req.user?.id);
      return res.status(200).json(new ApiResponse(200, data, 'Hostel application updated.'));
    } catch (err) {
      next(err);
    }
  }

  static async allocateBed(req, res, next) {
    try {
      const data = await HostelInfraAllocService.allocateBed(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Student bed allocated & fee linked cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async listAllocations(req, res, next) {
    try {
      const data = await HostelInfraAllocService.listAllocations(req.user);
      return res.status(200).json(new ApiResponse(200, data, 'Hostel allocations loaded.'));
    } catch (err) {
      next(err);
    }
  }

  static async listTransfers(req, res, next) {
    try {
      const data = await HostelOpsMessSafetyService.listTransferRequests();
      return res.status(200).json(new ApiResponse(200, data, 'Transfer requests loaded.'));
    } catch (err) {
      next(err);
    }
  }

  static async createTransfer(req, res, next) {
    try {
      const data = await HostelOpsMessSafetyService.createTransferRequest(req.body, req.user);
      return res.status(201).json(new ApiResponse(201, data, 'Room transfer request submitted.'));
    } catch (err) {
      next(err);
    }
  }

  static async decideTransfer(req, res, next) {
    try {
      const data = await HostelInfraAllocService.transferRoom(req.params.reqId, req.body, req.user?.id);
      return res.status(200).json(new ApiResponse(200, data, 'Room transfer processed cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async listVacating(req, res, next) {
    try {
      const data = await HostelOpsMessSafetyService.listVacatingRequests();
      return res.status(200).json(new ApiResponse(200, data, 'Vacating requests fetched.'));
    } catch (err) {
      next(err);
    }
  }

  static async submitVacating(req, res, next) {
    try {
      const data = await HostelOpsMessSafetyService.submitVacatingRequest(req.body, req.user);
      return res.status(201).json(new ApiResponse(201, data, 'Vacating request submitted.'));
    } catch (err) {
      next(err);
    }
  }

  static async processVacating(req, res, next) {
    try {
      const data = await HostelInfraAllocService.processVacating(req.params.vacId, req.body, req.user?.id);
      return res.status(200).json(new ApiResponse(200, data, 'Vacating workflow updated cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async listWardens(req, res, next) {
    try {
      const data = await HostelOpsMessSafetyService.listWardens();
      return res.status(200).json(new ApiResponse(200, data, 'Wardens loaded.'));
    } catch (err) {
      next(err);
    }
  }

  static async saveWarden(req, res, next) {
    try {
      const data = await HostelOpsMessSafetyService.saveWarden(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Warden assigned cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async listStaff(req, res, next) {
    try {
      const data = await HostelOpsMessSafetyService.listHostelStaff();
      return res.status(200).json(new ApiResponse(200, data, 'Hostel staff loaded.'));
    } catch (err) {
      next(err);
    }
  }

  static async saveStaff(req, res, next) {
    try {
      const data = await HostelOpsMessSafetyService.saveHostelStaff(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Hostel staff saved cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async listAttendance(req, res, next) {
    try {
      const data = await HostelOpsMessSafetyService.listHostelAttendance(req.query);
      return res.status(200).json(new ApiResponse(200, data, 'Hostel attendance records fetched.'));
    } catch (err) {
      next(err);
    }
  }

  static async markAttendance(req, res, next) {
    try {
      const data = await HostelOpsMessSafetyService.markHostelAttendance(req.body, req.user);
      return res.status(201).json(new ApiResponse(201, data, 'Hostel attendance recorded cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async listOutpasses(req, res, next) {
    try {
      const data = await HostelOpsMessSafetyService.listOutpasses();
      return res.status(200).json(new ApiResponse(200, data, 'Hostel outpasses fetched.'));
    } catch (err) {
      next(err);
    }
  }

  static async requestOutpass(req, res, next) {
    try {
      const data = await HostelOpsMessSafetyService.requestOutpass(req.body, req.user);
      return res.status(201).json(new ApiResponse(201, data, 'Hostel outpass submitted.'));
    } catch (err) {
      next(err);
    }
  }

  static async decideOutpass(req, res, next) {
    try {
      const data = await HostelOpsMessSafetyService.processOutpassDecision(req.params.outId, req.body, req.user);
      return res.status(200).json(new ApiResponse(200, data, 'Outpass action processed cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async listVisitors(req, res, next) {
    try {
      const data = await HostelOpsMessSafetyService.listVisitors(req.user);
      return res.status(200).json(new ApiResponse(200, data, 'Visitors fetched.'));
    } catch (err) {
      next(err);
    }
  }

  static async registerVisitor(req, res, next) {
    try {
      const data = await HostelOpsMessSafetyService.registerVisitor(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Visitor registered cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async processVisitorEvent(req, res, next) {
    try {
      const data = await HostelOpsMessSafetyService.processVisitorEvent(req.params.visitorId, req.body.action, req.user?.id);
      return res.status(200).json(new ApiResponse(200, data, 'Visitor status updated.'));
    } catch (err) {
      next(err);
    }
  }

  static async listMessData(req, res, next) {
    try {
      const data = await HostelOpsMessSafetyService.listMessData();
      return res.status(200).json(new ApiResponse(200, data, 'Mess facilities, menus & feedback loaded.'));
    } catch (err) {
      next(err);
    }
  }

  static async saveMessFacility(req, res, next) {
    try {
      const data = await HostelOpsMessSafetyService.saveMessFacility(req.body);
      return res.status(201).json(new ApiResponse(201, data, 'Mess facility saved.'));
    } catch (err) {
      next(err);
    }
  }

  static async publishMessMenu(req, res, next) {
    try {
      const data = await HostelOpsMessSafetyService.publishMessMenu(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Mess menu published cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async markMessAttendance(req, res, next) {
    try {
      const data = await HostelOpsMessSafetyService.markMessAttendance(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Meal attendance recorded cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async submitMessFeedback(req, res, next) {
    try {
      const data = await HostelOpsMessSafetyService.submitMessFeedback(req.body, req.user);
      return res.status(201).json(new ApiResponse(201, data, 'Mess feedback saved.'));
    } catch (err) {
      next(err);
    }
  }

  static async listMaintenanceAndSafety(req, res, next) {
    try {
      const data = await HostelOpsMessSafetyService.listMaintenanceAndSafety(req.user);
      return res.status(200).json(new ApiResponse(200, data, 'Maintenance & safety data loaded.'));
    } catch (err) {
      next(err);
    }
  }

  static async createMaintenance(req, res, next) {
    try {
      const data = await HostelOpsMessSafetyService.createMaintenance(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Hostel maintenance request created.'));
    } catch (err) {
      next(err);
    }
  }

  static async submitComplaint(req, res, next) {
    try {
      const data = await HostelOpsMessSafetyService.submitHostelComplaint(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Hostel complaint filed cleanly.'));
    } catch (err) {
      next(err);
    }
  }

  static async createDiscipline(req, res, next) {
    try {
      const data = await HostelOpsMessSafetyService.createDisciplineRecord(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Disciplinary case recorded (restricted access).'));
    } catch (err) {
      next(err);
    }
  }

  static async createIncident(req, res, next) {
    try {
      const data = await HostelOpsMessSafetyService.createIncident(req.body, req.user?.id);
      return res.status(201).json(new ApiResponse(201, data, 'Emergency / safety incident recorded.'));
    } catch (err) {
      next(err);
    }
  }

  static async updateSettings(req, res, next) {
    try {
      const data = await HostelOpsMessSafetyService.updateSettings(req.body, req.user?.id);
      return res.status(200).json(new ApiResponse(200, data, 'Hostel settings saved.'));
    } catch (err) {
      next(err);
    }
  }
}
