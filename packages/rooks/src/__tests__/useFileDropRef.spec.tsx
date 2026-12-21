import { vi } from "vitest";
import React from "react";
import { render, fireEvent } from "@testing-library/react";
import { useFileDropRef } from "@/hooks/useFileDropRef";

function createFileWithSize(name: string, type: string, size: number) {
  const content = new ArrayBuffer(size);
  return new File([content], name, { type });
}

describe("useFileDropRef", () => {
  const options: Parameters<typeof useFileDropRef>[0] = {
    accept: ["image/jpeg", "image/png"],
    maxFileSize: 1000000, // 1 MB
    maxFiles: 3,
  };
  const callbacks: Parameters<typeof useFileDropRef>[1] = {
    onDrop: vi.fn(),
    onFileAccepted: vi.fn(),
    onFileRejected: vi.fn(),
    onDragEnter: vi.fn(),
    onDragLeave: vi.fn(),
  };

  function TestComponent() {
    const dropAreaRef = useFileDropRef(options, callbacks);
    return <div ref={dropAreaRef} data-testid="drop-area" />;
  }

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("should handle drag enter and drag leave events", () => {
    expect.hasAssertions();
    render(<TestComponent />);
    const dropArea = document.querySelector("[data-testid=drop-area]");
    expect(dropArea).not.toBeNull();
    if (!dropArea) return;
    const file = createFileWithSize("test-image-1.jpeg", "image/jpeg", 2000000);
    fireEvent.dragEnter(dropArea, {
      dataTransfer: {
        files: [file],
      },
    });
    expect(callbacks.onDragEnter).toHaveBeenCalled();

    fireEvent.dragLeave(dropArea);
    expect(callbacks.onDragLeave).toHaveBeenCalled();
  });

  it("should handle drop event with valid files", () => {
    expect.hasAssertions();
    render(<TestComponent />);
    const dropArea = document.querySelector("[data-testid=drop-area]");
    expect(dropArea).not.toBeNull();
    if (!dropArea) return;
    const files: File[] = [
      createFileWithSize("test-image-1.jpeg", "image/jpeg", 500000),
      createFileWithSize("test-image-2.jpeg", "image/jpeg", 500000),
    ];

    fireEvent.drop(dropArea, {
      dataTransfer: {
        files,
      },
    });
    expect(callbacks.onFileRejected).not.toHaveBeenCalled();

    expect(callbacks.onDrop).toHaveBeenCalled();
    expect(callbacks.onFileAccepted).toHaveBeenCalledTimes(files.length);
  });

  it("should handle drop event with rejected files (invalid type and size)", () => {
    expect.hasAssertions();
    render(<TestComponent />);
    const dropArea = document.querySelector("[data-testid=drop-area]");
    expect(dropArea).not.toBeNull();
    if (!dropArea) return;
    const files: File[] = [
      createFileWithSize("test-image-1.jpeg", "image/jpeg", 5000000),
      createFileWithSize("test-image-2.jpeg", "image/jpeg", 5000000),
    ];

    fireEvent.drop(dropArea, {
      dataTransfer: {
        files,
      },
    });

    expect(callbacks.onDrop).toHaveBeenCalled();
    expect(callbacks.onFileAccepted).not.toHaveBeenCalled();
    expect(callbacks.onFileRejected).toHaveBeenCalledTimes(files.length);
  });

  it("should handle drop event with rejected files (too many files)", () => {
    expect.hasAssertions();
    render(<TestComponent />);
    const dropArea = document.querySelector("[data-testid=drop-area]");
    expect(dropArea).not.toBeNull();
    if (!dropArea) return;
    const files: File[] = [
      createFileWithSize("test-image-1.jpeg", "image/jpeg", 5000000),
      createFileWithSize("test-image-2.jpeg", "image/jpeg", 5000000),
      createFileWithSize("test-image-3.jpeg", "image/jpeg", 5000000),
      createFileWithSize("test-image-4.jpeg", "image/jpeg", 5000000),
    ];

    fireEvent.drop(dropArea, {
      dataTransfer: {
        files,
      },
    });

    expect(callbacks.onDrop).toHaveBeenCalledWith([], files);
    expect(callbacks.onFileAccepted).not.toHaveBeenCalled();
    expect(callbacks.onFileRejected).toHaveBeenCalledTimes(files.length);
    for (const file of files) {
      expect(callbacks.onFileRejected).toHaveBeenCalledWith(
        file,
        "Exceeded maximum number of files"
      );
    }
  });

  it("should handle drop event with a mix of valid and rejected files", () => {
    expect.hasAssertions();
    render(<TestComponent />);
    const dropArea = document.querySelector("[data-testid=drop-area]");
    expect(dropArea).not.toBeNull();
    if (!dropArea) return;
    const files: File[] = [
      createFileWithSize("test-image-1.jpeg", "image/jpeg", 5000000),
      createFileWithSize("test-image-2.jpeg", "image/jpeg", 5000000),
      createFileWithSize("test-image-3.jpeg", "image/jpeg", 500000),
    ];

    fireEvent.drop(dropArea, {
      dataTransfer: {
        files,
      },
    });

    expect(callbacks.onDrop).toHaveBeenCalled();
    expect(callbacks.onFileAccepted).toHaveBeenCalledTimes(1);
    expect(callbacks.onFileRejected).toHaveBeenCalledTimes(2);
  });

  it("treats maxFiles zero as rejecting every dropped file", () => {
    expect.hasAssertions();
    const onDrop = vi.fn();
    const onFileRejected = vi.fn();

    function ZeroFileDropZone() {
      const ref = useFileDropRef(
        { maxFiles: 0 },
        { onDrop, onFileRejected }
      );
      return <div ref={ref} data-testid="zero-file-drop-area" />;
    }

    const { getByTestId } = render(<ZeroFileDropZone />);
    const file = createFileWithSize("file.txt", "text/plain", 1);

    fireEvent.drop(getByTestId("zero-file-drop-area"), {
      dataTransfer: { files: [file] },
    });

    expect(onDrop).toHaveBeenCalledWith([], [file]);
    expect(onFileRejected).toHaveBeenCalledWith(
      file,
      "Exceeded maximum number of files"
    );
  });

  it("treats maxFileSize zero as an exact byte-size boundary", () => {
    expect.hasAssertions();
    const onDrop = vi.fn();
    const onFileAccepted = vi.fn();
    const onFileRejected = vi.fn();

    function ZeroByteDropZone() {
      const ref = useFileDropRef(
        { maxFileSize: 0 },
        { onDrop, onFileAccepted, onFileRejected }
      );
      return <div ref={ref} data-testid="zero-byte-drop-area" />;
    }

    const { getByTestId } = render(<ZeroByteDropZone />);
    const emptyFile = createFileWithSize("empty.txt", "text/plain", 0);
    const nonEmptyFile = createFileWithSize("non-empty.txt", "text/plain", 1);

    fireEvent.drop(getByTestId("zero-byte-drop-area"), {
      dataTransfer: { files: [emptyFile, nonEmptyFile] },
    });

    expect(onDrop).toHaveBeenCalledWith([emptyFile], [nonEmptyFile]);
    expect(onFileAccepted).toHaveBeenCalledWith(emptyFile);
    expect(onFileRejected).toHaveBeenCalledWith(
      nonEmptyFile,
      "File size exceeds the limit"
    );
  });

  it("rejects files whose MIME type is not in accept", () => {
    expect.hasAssertions();
    render(<TestComponent />);
    const dropArea = document.querySelector("[data-testid=drop-area]")!;
    const file = createFileWithSize("doc.txt", "text/plain", 100);

    fireEvent.drop(dropArea, {
      dataTransfer: { files: [file] },
    });

    expect(callbacks.onDrop).toHaveBeenCalledWith([], [file]);
    expect(callbacks.onFileAccepted).not.toHaveBeenCalled();
    expect(callbacks.onFileRejected).toHaveBeenCalledWith(
      file,
      "File type not allowed"
    );
  });

  it("prevents default on dragover events", () => {
    expect.hasAssertions();
    render(<TestComponent />);
    const dropArea = document.querySelector("[data-testid=drop-area]")!;
    const dragOverEvent = new Event("dragover", { cancelable: true });

    dropArea.dispatchEvent(dragOverEvent);
    expect(dragOverEvent.defaultPrevented).toBe(true);
  });

  it("handles drop events with no dataTransfer and default options/callbacks", () => {
    expect.hasAssertions();
    function DefaultDropZone() {
      const ref = useFileDropRef();
      return <div ref={ref} data-testid="default-drop-area" />;
    }

    const { getByTestId } = render(<DefaultDropZone />);
    expect(() => {
      fireEvent.drop(getByTestId("default-drop-area"));
    }).not.toThrow();
  });

});
