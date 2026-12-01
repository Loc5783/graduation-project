import { useEffect, useRef, useState } from 'react';
import { useAuthContext } from '../../../context/AuthContext.jsx';
import { useMyDevices } from '../../../context/MyDevicesContext.jsx';
import { useNotificationContext } from '../../../context/NotificationContext.jsx';
import { isPreviewMode } from '../../../services/authService.js';
import {
  deleteOwnNotifications,
  downloadPrivacyCsv,
  downloadPrivacyExportFile,
  getPrivacyExportPreview,
  getPrivacyReport
} from '../../../services/privacyDataService.js';
import { PRIVACY_DATA_COPY } from './privacyDataCopy.js';

export function usePrivacyDataActions({ lang }) {
  const isEn = lang === 'en';
  const copy = PRIVACY_DATA_COPY[lang] || PRIVACY_DATA_COPY.vi;
  const { currentUser, handleUnauthorized } = useAuthContext();
  const { refresh: refreshNotifications } = useNotificationContext();
  const myDevices = useMyDevices();
  const preview = isPreviewMode();

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [downloadSuccess, setDownloadSuccess] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [report, setReport] = useState(null);

  const [selectedGroups, setSelectedGroups] = useState({
    telemetry: true,
    alerts: true,
    security: true,
    sharing: true,
    profile: true,
    devices: true
  });
  const [days, setDays] = useState(30);
  const [previewData, setPreviewData] = useState(null);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);

  const opSeqRef = useRef(0);
  const exportControllerRef = useRef(null);
  const userIdRef = useRef(currentUser?.id);
  userIdRef.current = currentUser?.id;

  const devicesList = myDevices?.devices || [];
  const ownedDevices = devicesList.filter((d) => d.access === 'owner');
  const isOnlyViewer = devicesList.length > 0 && ownedDevices.length === 0;

  useEffect(() => {
    opSeqRef.current += 1;
    setBusy(false);
    setReport(null);
    setConfirming(false);
    setMessage('');
    setDownloadSuccess('');
    setShowPreviewModal(false);
    setPreviewData(null);
    return () => {
      opSeqRef.current += 1;
      exportControllerRef.current?.abort();
    };
  }, [currentUser?.id]);

  const toggleGroup = (key) => {
    if (isOnlyViewer && (key === 'telemetry' || key === 'sharing')) return;
    setSelectedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handlePreview = async () => {
    if (busy || preview || previewLoading) return;
    const mySeq = ++opSeqRef.current;
    const reqUserId = currentUser?.id;
    setPreviewLoading(true);
    setMessage('');
    setDownloadSuccess('');

    const activeGroups = Object.keys(selectedGroups).filter((k) => selectedGroups[k]);
    if (activeGroups.length === 0) {
      setMessage(isEn ? 'Please select at least one data category.' : 'Vui lòng chọn ít nhất một loại dữ liệu muốn xuất.');
      setPreviewLoading(false);
      return;
    }

    try {
      const res = await getPrivacyExportPreview({
        groups: activeGroups,
        days: Number(days),
        deviceIds: ownedDevices.map((d) => d.id)
      });

      if (mySeq !== opSeqRef.current || reqUserId !== userIdRef.current) return;
      if (res.success && res.data) {
        setPreviewData(res.data);
        setShowPreviewModal(true);
      } else {
        if (res.status === 401) handleUnauthorized(reqUserId);
        setMessage(res.message || copy.error);
      }
    } catch {
      if (mySeq === opSeqRef.current && reqUserId === userIdRef.current) {
        setMessage(copy.error);
      }
    } finally {
      if (mySeq === opSeqRef.current && reqUserId === userIdRef.current) {
        setPreviewLoading(false);
      }
    }
  };

  const handleDownloadFile = async (format = 'csv') => {
    if (busy || preview) return;
    const mySeq = ++opSeqRef.current;
    const reqUserId = currentUser?.id;
    setBusy(true);
    setMessage('');
    setDownloadSuccess('');

    const activeGroups = Object.keys(selectedGroups).filter((k) => selectedGroups[k]);
    try {
      const res = await downloadPrivacyExportFile({
        groups: activeGroups,
        days: Number(days),
        deviceIds: ownedDevices.map((d) => d.id),
        format
      });

      if (mySeq !== opSeqRef.current || reqUserId !== userIdRef.current) return;
      if (res.success) {
        setDownloadSuccess(
          isEn
            ? `Downloaded ${res.filename} (${Math.round(res.size / 1024)} KB) successfully.`
            : `Đã tải về tệp ${res.filename} (${Math.round(res.size / 1024)} KB) thành công.`
        );
      } else {
        if (res.status === 401) handleUnauthorized(reqUserId);
        setMessage(res.message || copy.error);
      }
    } catch {
      if (mySeq === opSeqRef.current && reqUserId === userIdRef.current) {
        setMessage(copy.error);
      }
    } finally {
      if (mySeq === opSeqRef.current && reqUserId === userIdRef.current) {
        setBusy(false);
      }
    }
  };

  const csv = async () => {
    if (busy || preview) return;
    const mySeq = ++opSeqRef.current;
    const reqUserId = currentUser?.id;
    const controller = new AbortController();
    exportControllerRef.current = controller;
    setBusy(true);
    setMessage('');
    try {
      const result = await downloadPrivacyCsv(controller.signal);
      if (mySeq !== opSeqRef.current || reqUserId !== userIdRef.current) return;
      if (!result.success) {
        if (result.status === 401) handleUnauthorized(reqUserId);
        setMessage(copy.error);
      }
    } catch {
      if (mySeq === opSeqRef.current && reqUserId === userIdRef.current) setMessage(copy.error);
    } finally {
      if (exportControllerRef.current === controller) exportControllerRef.current = null;
      if (mySeq === opSeqRef.current && reqUserId === userIdRef.current) setBusy(false);
    }
  };

  const showReport = async () => {
    if (busy || preview) return;
    const mySeq = ++opSeqRef.current;
    const reqUserId = currentUser?.id;
    setBusy(true);
    setMessage('');
    let result;
    try {
      result = await getPrivacyReport();
    } catch {
      result = { success: false, status: 0 };
    }
    if (mySeq !== opSeqRef.current || reqUserId !== userIdRef.current) return;
    setBusy(false);
    if (result.success && result.data?.profile) {
      setReport(result.data);
    } else {
      if (result.status === 401) handleUnauthorized(reqUserId);
      setMessage(copy.error);
    }
  };

  const remove = async () => {
    if (busy || preview || !confirming) return;
    const mySeq = ++opSeqRef.current;
    const reqUserId = currentUser?.id;
    setBusy(true);
    setMessage('');
    try {
      const result = await deleteOwnNotifications();
      if (mySeq !== opSeqRef.current || reqUserId !== userIdRef.current) return;
      if (result.success && Number.isInteger(result.data?.deletedCount)) {
        setConfirming(false);
        setMessage(copy.deleted);
        void refreshNotifications();
      } else {
        if (result.status === 401 && reqUserId === userIdRef.current) {
          handleUnauthorized(reqUserId);
        }
        setMessage(copy.error);
      }
    } catch {
      if (mySeq === opSeqRef.current && reqUserId === userIdRef.current) {
        setMessage(copy.error);
      }
    } finally {
      if (mySeq === opSeqRef.current && reqUserId === userIdRef.current) {
        setBusy(false);
      }
    }
  };

  return {
    copy,
    isEn,
    preview,
    busy,
    message,
    downloadSuccess,
    confirming,
    setConfirming,
    report,
    setReport,
    selectedGroups,
    toggleGroup,
    days,
    setDays,
    previewData,
    showPreviewModal,
    setShowPreviewModal,
    previewLoading,
    isOnlyViewer,
    handlePreview,
    handleDownloadFile,
    csv,
    showReport,
    remove
  };
}
