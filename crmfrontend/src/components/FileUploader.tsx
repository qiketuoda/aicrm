// 文件上传组件
import React, { useState, useCallback } from 'react';
import { Upload, message, List, Button, Spin, Progress } from 'antd';
import { UploadOutlined, DeleteOutlined, FileOutlined } from '@ant-design/icons';
import { fileService, TempFileUploadResult } from '@/services/fileService';
import { useSession } from '@/hooks/useSession';

interface UploadedFile extends TempFileUploadResult {
  uid: string;
  name: string;
  status: 'uploading' | 'done' | 'error';
  percent?: number;
}

interface FileUploaderProps {
  onFileListChange?: (files: UploadedFile[]) => void;
  maxFileCount?: number;
  accept?: string;
  sessionId?: string;
}

export const FileUploader: React.FC<FileUploaderProps> = ({
  onFileListChange,
  maxFileCount = 10,
  accept,
  sessionId: externalSessionId
}) => {
  const [fileList, setFileList] = useState<UploadedFile[]>([]);
  const [uploading, setUploading] = useState(false);
  
  const { sessionInfo, createSession } = useSession('contract');
  
  const sessionId = externalSessionId || sessionInfo.sessionId;

  const handleUpload = useCallback(async (file: File) => {
    if (!sessionId) {
      message.error('会话无效，请刷新页面重试');
      return false;
    }
    
    const uploadingFile: UploadedFile = {
      uid: `${Date.now()}_${Math.random()}`,
      name: file.name,
      status: 'uploading',
      percent: 0,
      tempFileId: 0,
      sessionId: '',
      storagePath: '',
      originalName: file.name,
      size: file.size,
      contentType: file.type,
      storageType: ''
    };
    
    setFileList(prev => [...prev, uploadingFile]);
    
    try {
      const result = await fileService.uploadTempFile({
        file,
        sessionId,
        businessType: 'contract',
        operationType: 'upload'
      });
      
      const updatedFile: UploadedFile = {
        ...result,
        uid: uploadingFile.uid,
        name: file.name,
        status: 'done'
      };
      
      setFileList(prev => prev.map(f => f.uid === uploadingFile.uid ? updatedFile : f));
      onFileListChange?.(fileList.concat(updatedFile));
      message.success(`${file.name} 上传成功`);
      return true;
    } catch (error) {
      setFileList(prev => prev.map(f => 
        f.uid === uploadingFile.uid 
          ? { ...f, status: 'error' } 
          : f
      ));
      message.error(`${file.name} 上传失败`);
      return false;
    }
  }, [sessionId, onFileListChange]);

  const handleRemove = useCallback(async (file: UploadedFile) => {
    if (!sessionId) {
      message.error('会话无效，请刷新页面重试');
      return false;
    }
    
    try {
      if (file.tempFileId) {
        await fileService.deleteTempFile(file.tempFileId, sessionId);
      }
      
      setFileList(prev => prev.filter(f => f.uid !== file.uid));
      onFileListChange?.(fileList.filter(f => f.uid !== file.uid));
      message.success(`${file.name} 删除成功`);
      return true;
    } catch (error) {
      message.error(`${file.name} 删除失败`);
      return false;
    }
  }, [sessionId, onFileListChange]);

  const beforeUpload = (file: File) => {
    if (fileList.length >= maxFileCount) {
      message.error(`最多只能上传 ${maxFileCount} 个文件`);
      return false;
    }
    
    handleUpload(file);
    return false;
  };

  return (
    <div>
      <Upload
        beforeUpload={beforeUpload}
        fileList={[]}
        accept={accept}
        showUploadList={false}
      >
        <Button icon={<UploadOutlined />}>选择文件</Button>
      </Upload>
      
      <List
        dataSource={fileList}
        renderItem={(file) => (
          <List.Item
            actions={[
              file.status === 'uploading' ? (
                <Spin size="small" />
              ) : (
                <Button
                  type="text"
                  icon={<DeleteOutlined />}
                  onClick={() => handleRemove(file)}
                  danger
                />
              )
            ]}
          >
            <List.Item.Meta
              avatar={<FileOutlined />}
              title={
                <div>
                  {file.name}
                  {file.status === 'uploading' && file.percent && (
                    <Progress percent={Math.round(file.percent)} size="small" />
                  )}
                </div>
              }
              description={
                file.status === 'error' ? (
                  <span style={{ color: 'red' }}>上传失败</span>
                ) : (
                  <span>{(file.size / 1024).toFixed(2)} KB</span>
                )
              }
            />
          </List.Item>
        )}
      />
    </div>
  );
};