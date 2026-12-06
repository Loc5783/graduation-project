import {describe,it,expect,vi,beforeEach} from 'vitest';
vi.mock('../src/models/RegisteredDevice.js',()=>({default:{findOne:vi.fn()}}));
vi.mock('../src/models/MaintenanceRecord.js',()=>({default:{create:vi.fn(),findOne:vi.fn()},MAINTENANCE_STATUSES:['SCHEDULED','IN_PROGRESS','COMPLETED','CANCELLED']}));
vi.mock('../src/services/activityLog.js',()=>({recordActivity:vi.fn()}));
import Device from '../src/models/RegisteredDevice.js';
import Record from '../src/models/MaintenanceRecord.js';
import {createDeviceMaintenance,updateMaintenanceStatus,resolveMaintenanceRecord} from '../src/services/maintenanceService.js';
import {getDeviceAccess} from '../src/services/deviceAccess.js';
describe('Owner maintenance journal',()=>{
 beforeEach(()=>{vi.clearAllMocks();Device.findOne.mockResolvedValue({deviceId:'smart-bin',ownerUserId:'owner',ownershipEpoch:0,viewerUserIds:[]});Record.create.mockImplementation(async d=>({...d,_id:'record'}));});
 it('creates a journal without granting access even with legacy permission input',async()=>{const r=await createDeviceMaintenance('owner','smart-bin',{issueDescription:'Kiểm tra cảm biến',scheduledStart:'2026-12-06T10:00:00.000Z',scheduledEnd:'2026-12-06T11:00:00.000Z',technicianEmail:'tech@example.com',allowedScopes:['history']});expect(r.ok).toBe(true);expect(Record.create.mock.calls[0][0]).toMatchObject({technicianName:'Chủ nhà',technicianUserId:null,technicianEmail:null,allowedScopes:[],expiresAt:null});});
 it('rejects an estimated end before the start',async()=>{const r=await createDeviceMaintenance('owner','smart-bin',{issueDescription:'Kiểm tra cảm biến',scheduledStart:'2026-12-06T11:00:00.000Z',scheduledEnd:'2026-12-06T10:00:00.000Z'});expect(r.code).toBe('INVALID_END_DATE');expect(Record.create).not.toHaveBeenCalled();});
 it('rejects non-owner creation',async()=>{expect((await createDeviceMaintenance('other','smart-bin',{issueDescription:'Kiểm tra cảm biến'})).statusCode).toBe(403);expect(Record.create).not.toHaveBeenCalled();});
 it('does not grant a technician device access from an old ticket',async()=>{expect((await getDeviceAccess('tech','smart-bin')).canView).toBe(false);expect(Record.findOne).not.toHaveBeenCalled();});
 it('reopens a completed ticket when the issue remains',async()=>{const record={_id:'507f1f77bcf86cd799439011',deviceId:'smart-bin',ownerUserId:'owner',ownershipEpoch:0,status:'COMPLETED',ownerResolved:null,save:vi.fn()};Record.findOne.mockResolvedValue(record);const r=await resolveMaintenanceRecord('owner','smart-bin',record._id,{ownerResolved:false,ownerResolutionNotes:'Vẫn còn lỗi cảm biến'});expect(r.ok).toBe(true);expect(record.status).toBe('IN_PROGRESS');expect(record.ownerResolved).toBeNull();expect(record.save).toHaveBeenCalled();});
 it('closes a completed ticket when the owner confirms repair',async()=>{const record={_id:'507f1f77bcf86cd799439011',deviceId:'smart-bin',ownerUserId:'owner',ownershipEpoch:0,status:'COMPLETED',ownerResolved:null,save:vi.fn()};Record.findOne.mockResolvedValue(record);const r=await resolveMaintenanceRecord('owner','smart-bin',record._id,{ownerResolved:true});expect(r.ok).toBe(true);expect(record.status).toBe('COMPLETED');expect(record.ownerResolved).toBe(true);});
 it('rejects technician status updates on old tickets',async()=>{Record.findOne.mockResolvedValue({ownerUserId:'owner',technicianUserId:'tech'});expect((await updateMaintenanceStatus('tech','smart-bin','507f1f77bcf86cd799439011',{status:'IN_PROGRESS'})).statusCode).toBe(403);});
});
