import React, { useState } from 'react';
import { Download, FileText, RefreshCw, Scissors, ArrowRight, FileArchive, AlertTriangle, HelpCircle, AlertCircle, Moon, Sun } from 'lucide-react';

/**
 * --- PART 1: LOGIC (JAVASCRIPT) ---
 * This section handles the Huffman Coding Algorithm.
 * It runs entirely in the browser (Client-Side).
 */

class PriorityQueue {
  constructor(comparator = (a, b) => a - b) {
    this.heap = [];
    this.comparator = comparator;
  }
  push(val) {
    this.heap.push(val);
    this.bubbleUp();
  }
  pop() {
    const top = this.heap[0];
    const bottom = this.heap.pop();
    if (this.heap.length > 0) {
      this.heap[0] = bottom;
      this.bubbleDown();
    }
    return top;
  }
  bubbleUp() {
    let idx = this.heap.length - 1;
    while (idx > 0) {
      let parentIdx = Math.floor((idx - 1) / 2);
      if (this.comparator(this.heap[idx], this.heap[parentIdx]) < 0) {
        [this.heap[idx], this.heap[parentIdx]] = [this.heap[parentIdx], this.heap[idx]];
        idx = parentIdx;
      } else break;
    }
  }
  bubbleDown() {
    let idx = 0;
    while (true) {
      let left = 2 * idx + 1;
      let right = 2 * idx + 2;
      let swap = null;
      if (left < this.heap.length && this.comparator(this.heap[left], this.heap[idx]) < 0) swap = left;
      if (right < this.heap.length && this.comparator(this.heap[right], swap === null ? this.heap[idx] : this.heap[left]) < 0) swap = right;
      if (swap === null) break;
      [this.heap[idx], this.heap[swap]] = [this.heap[swap], this.heap[idx]];
      idx = swap;
    }
  }
  size() { return this.heap.length; }
}

class HuffmanNode {
  constructor(char, freq, left = null, right = null) {
    this.char = char; 
    this.freq = freq;
    this.left = left;
    this.right = right;
  }
}

const HuffmanEngine = {
  // Step 1: Count frequency of every byte
  getFrequencies: (data) => {
    const freqs = new Map();
    for (let byte of data) {
      freqs.set(byte, (freqs.get(byte) || 0) + 1);
    }
    return freqs;
  },

  // Step 2: Build the Huffman Tree
  buildTree: (freqs) => {
    const pq = new PriorityQueue((a, b) => a.freq - b.freq);
    freqs.forEach((freq, char) => {
      pq.push(new HuffmanNode(char, freq));
    });

    while (pq.size() > 1) {
      const left = pq.pop();
      const right = pq.pop();
      const parent = new HuffmanNode(null, left.freq + right.freq, left, right);
      pq.push(parent);
    }
    return pq.pop();
  },

  // Step 3: Generate Binary Codes
  generateCodes: (node, code = "", mapping = {}) => {
    if (!node) return;
    if (node.char !== null) {
      mapping[node.char] = code;
      return;
    }
    HuffmanEngine.generateCodes(node.left, code + "0", mapping);
    HuffmanEngine.generateCodes(node.right, code + "1", mapping);
    return mapping;
  },

  // Step 4: Compress
  compress: (fileData, originalFileName) => {
    const freqs = HuffmanEngine.getFrequencies(fileData);
    const tree = HuffmanEngine.buildTree(freqs);
    const codes = HuffmanEngine.generateCodes(tree);
    
    let totalBits = 0;
    for(let byte of fileData) {
      totalBits += codes[byte].length;
    }
    
    const padding = (8 - (totalBits % 8)) % 8;
    const totalBytes = (totalBits + padding) / 8;
    const outputData = new Uint8Array(totalBytes);
    
    let currentByte = 0;
    let bitCount = 0;
    let byteIndex = 0;

    for (let byte of fileData) {
      const code = codes[byte];
      for (let i = 0; i < code.length; i++) {
        const bit = code[i] === '1' ? 1 : 0;
        currentByte = (currentByte << 1) | bit;
        bitCount++;
        
        if (bitCount === 8) {
          outputData[byteIndex++] = currentByte;
          currentByte = 0;
          bitCount = 0;
        }
      }
    }

    if (bitCount > 0) {
      currentByte = currentByte << padding;
      outputData[byteIndex] = currentByte;
    }

    // Header logic
    const headerObj = {
      f: Array.from(freqs.entries()),
      p: padding,
      n: originalFileName 
    };
    
    const headerString = JSON.stringify(headerObj);
    const headerBytes = new TextEncoder().encode(headerString);
    
    const lengthBuffer = new ArrayBuffer(4);
    new DataView(lengthBuffer).setUint32(0, headerBytes.length);
    
    const finalBlob = new Blob([lengthBuffer, headerBytes, outputData], { type: "application/octet-stream" });
    
    return {
      blob: finalBlob,
      originalSize: fileData.length,
      compressedSize: finalBlob.size,
      map: freqs
    };
  },

  // Step 5: Decompress
  decompress: async (blob) => {
    const buffer = await blob.arrayBuffer();
    const view = new DataView(buffer);
    
    const headerLength = view.getUint32(0);
    const headerBuffer = buffer.slice(4, 4 + headerLength);
    const headerString = new TextDecoder().decode(headerBuffer);
    const headerObj = JSON.parse(headerString);
    
    const freqs = new Map(headerObj.f);
    const padding = headerObj.p;
    const originalName = headerObj.n || "restored_file"; 
    
    const tree = HuffmanEngine.buildTree(freqs);
    
    const bodyBuffer = new Uint8Array(buffer.slice(4 + headerLength));
    
    const output = [];
    let node = tree;
    
    for (let i = 0; i < bodyBuffer.length; i++) {
      let byte = bodyBuffer[i];
      let bitsToRead = 8;
      if (i === bodyBuffer.length - 1) {
        bitsToRead = 8 - padding;
      }
      
      for (let bit = 7; bit >= (8 - bitsToRead); bit--) {
        const val = (byte >> bit) & 1;
        
        if (val === 0) node = node.left;
        else node = node.right;
        
        if (node.char !== null) {
          output.push(node.char);
          node = tree; 
        }
      }
    }
    
    return {
      data: new Uint8Array(output),
      fileName: originalName
    };
  }
};

/**
 * --- PART 2: UI COMPONENTS & ANIMATIONS ---
 */

// 1. CSS for Roaming Animation (Injected into head)
const AnimationStyles = () => (
  <style>{`
    @keyframes roam {
      0% { transform: translate(0, 0) scale(1); }
      33% { transform: translate(30px, -50px) scale(1.1); }
      66% { transform: translate(-20px, 20px) scale(0.9); }
      100% { transform: translate(0, 0) scale(1); }
    }
    .shape-roam {
      animation: roam 20s infinite ease-in-out;
    }
    .shape-delay-1 { animation-delay: 0s; }
    .shape-delay-2 { animation-delay: -5s; }
    .shape-delay-3 { animation-delay: -10s; }
  `}</style>
);

// 2. The Background Blobs Component
const BackgroundShapes = () => (
  <div className="absolute inset-0 overflow-hidden pointer-events-none z-0">
    <div className="absolute top-[-10%] left-[-10%] w-96 h-96 bg-purple-300 dark:bg-purple-900 rounded-full mix-blend-multiply dark:mix-blend-soft-light filter blur-3xl opacity-70 shape-roam shape-delay-1"></div>
    <div className="absolute top-[-10%] right-[-10%] w-96 h-96 bg-indigo-300 dark:bg-indigo-900 rounded-full mix-blend-multiply dark:mix-blend-soft-light filter blur-3xl opacity-70 shape-roam shape-delay-2"></div>
    <div className="absolute bottom-[-20%] left-[20%] w-96 h-96 bg-pink-300 dark:bg-pink-900 rounded-full mix-blend-multiply dark:mix-blend-soft-light filter blur-3xl opacity-70 shape-roam shape-delay-3"></div>
  </div>
);

const Card = ({ children, className = "" }) => (
  <div className={`relative bg-white/80 dark:bg-slate-800/90 backdrop-blur-sm rounded-xl shadow-lg border border-indigo-100 dark:border-slate-700 p-6 transition-colors duration-300 ${className}`}>
    {children}
  </div>
);

const Button = ({ onClick, disabled, variant = "primary", children, icon: Icon }) => {
  const baseClass = "flex items-center justify-center px-4 py-3 rounded-lg font-medium transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed";
  const variants = {
    primary: "bg-indigo-600 hover:bg-indigo-500 text-white shadow-md hover:shadow-lg transform active:scale-95 dark:bg-indigo-500 dark:hover:bg-indigo-400",
    secondary: "bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 shadow-sm dark:bg-slate-700 dark:text-gray-200 dark:border-slate-600 dark:hover:bg-slate-600",
    danger: "bg-red-50 text-red-600 hover:bg-red-100 border border-red-100 dark:bg-red-900/20 dark:text-red-400 dark:border-red-900/30"
  };
  
  return (
    <button 
      onClick={onClick} 
      disabled={disabled}
      className={`${baseClass} ${variants[variant]}`}
    >
      {Icon && <Icon className="w-5 h-5 mr-2" />}
      {children}
    </button>
  );
};

export default function HuffmanApp() {
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [activeTab, setActiveTab] = useState('compress'); 
  const [file, setFile] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [stats, setStats] = useState(null);
  const [resultBlob, setResultBlob] = useState(null);
  const [restoredFileName, setRestoredFileName] = useState("");
  const [error, setError] = useState("");
  const [frequencyMap, setFrequencyMap] = useState(null);

  const toggleTheme = () => setIsDarkMode(!isDarkMode);

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setStats(null);
      setResultBlob(null);
      setFrequencyMap(null);
      setRestoredFileName("");
      setError("");
    }
  };

  const formatBytes = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const processFile = async () => {
    if (!file) return;
    setIsProcessing(true);
    setError("");

    try {
      if (activeTab === 'compress') {
        const buffer = await file.arrayBuffer();
        const data = new Uint8Array(buffer);
        
        const result = HuffmanEngine.compress(data, file.name);
        
        setStats({
          original: result.originalSize,
          compressed: result.compressedSize,
          ratio: ((1 - result.compressedSize / result.originalSize) * 100).toFixed(1)
        });
        setResultBlob(result.blob);
        setFrequencyMap(result.map);
        
      } else {
        if (!file.name.endsWith('.huff')) {
          throw new Error("Please upload a valid .huff file for decompression.");
        }
        
        const result = await HuffmanEngine.decompress(file);
        
        setResultBlob(new Blob([result.data]));
        setRestoredFileName(result.fileName);
        
        setStats({
          original: file.size, 
          compressed: result.data.length,
          isDecompression: true
        });
      }
    } catch (err) {
      console.error(err);
      setError(err.message || "An error occurred during processing.");
    } finally {
      setIsProcessing(false);
    }
  };

  const downloadFile = () => {
    if (!resultBlob) return;
    const url = URL.createObjectURL(resultBlob);
    const a = document.createElement('a');
    a.href = url;
    
    if (activeTab === 'compress') {
      a.download = file.name + ".huff";
    } else {
      a.download = restoredFileName || "restored_file";
    }
    
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    // Toggle 'dark' class on wrapper div
    <div className={isDarkMode ? "dark" : ""}>
      <AnimationStyles />
      <div className="min-h-screen bg-gray-50 dark:bg-slate-900 text-gray-800 dark:text-gray-100 font-sans p-6 transition-colors duration-300 relative overflow-hidden">
        
        {/* Animated Background */}
        <BackgroundShapes />

        {/* Theme Toggle Button */}
        <div className="absolute top-6 right-6 z-20">
          <button 
            onClick={toggleTheme}
            className="p-3 rounded-full bg-white/80 dark:bg-slate-800/80 shadow-lg backdrop-blur-sm border border-indigo-100 dark:border-slate-700 text-indigo-600 dark:text-yellow-400 hover:scale-110 transition-transform"
          >
            {isDarkMode ? <Sun className="w-6 h-6" /> : <Moon className="w-6 h-6" />}
          </button>
        </div>

        <div className="max-w-4xl mx-auto space-y-8 relative z-10">
          
          <header className="text-center space-y-2 pt-8">
            <div className="inline-flex items-center justify-center p-3 bg-white dark:bg-slate-800 rounded-full shadow-md mb-4 border border-indigo-50 dark:border-slate-700">
              <FileArchive className="w-8 h-8 text-indigo-600 dark:text-indigo-400" />
            </div>
            <h1 className="text-4xl font-extrabold text-gray-900 dark:text-white tracking-tight">
              Huffman<span className="text-indigo-600 dark:text-indigo-400">Compress</span>
            </h1>
            <p className="text-lg text-gray-600 dark:text-slate-400 max-w-2xl mx-auto">
              Secure, client-side lossless compression for any file type.
            </p>
          </header>

          <div className="grid lg:grid-cols-3 gap-8">
            
            <div className="lg:col-span-2 space-y-6">
              <Card>
                {/* Tabs */}
                <div className="flex space-x-1 bg-gray-100 dark:bg-slate-900/50 p-1 rounded-lg mb-6">
                  {['compress', 'decompress'].map((tab) => (
                    <button
                      key={tab}
                      onClick={() => { setActiveTab(tab); setFile(null); setStats(null); setError(""); }}
                      className={`flex-1 py-2 px-4 rounded-md text-sm font-semibold transition-all ${
                        activeTab === tab 
                          ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm' 
                          : 'text-gray-500 dark:text-slate-400 hover:text-gray-700 dark:hover:text-slate-200'
                      }`}
                    >
                      {tab.charAt(0).toUpperCase() + tab.slice(1)}
                    </button>
                  ))}
                </div>

                {/* Upload Zone */}
                <div className="border-2 border-dashed border-indigo-200 dark:border-slate-600 rounded-xl p-8 text-center bg-indigo-50/50 dark:bg-slate-800/50 hover:bg-indigo-50 dark:hover:bg-slate-800 transition-colors">
                  <input type="file" onChange={handleFileChange} className="hidden" id="file-upload" />
                  <label htmlFor="file-upload" className="cursor-pointer block">
                    <div className="w-16 h-16 bg-indigo-100 dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 rounded-full flex items-center justify-center mx-auto mb-4">
                      {activeTab === 'compress' ? <Scissors className="w-8 h-8" /> : <RefreshCw className="w-8 h-8" />}
                    </div>
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-1">
                      {file ? file.name : `Drop a file to ${activeTab}`}
                    </h3>
                    <p className="text-sm text-gray-500 dark:text-slate-400">
                      {file ? formatBytes(file.size) : "or click to browse"}
                    </p>
                  </label>
                </div>

                {/* Error Box */}
                {error && (
                  <div className="mt-4 p-4 bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300 rounded-lg flex items-center border border-red-100 dark:border-red-900/30">
                    <AlertCircle className="w-5 h-5 mr-2" />
                    {error}
                  </div>
                )}

                {/* Action Buttons */}
                <div className="mt-6 flex gap-4">
                  <Button 
                    onClick={processFile} 
                    disabled={!file || isProcessing}
                    icon={activeTab === 'compress' ? Scissors : RefreshCw}
                    className="flex-1"
                  >
                    {isProcessing ? 'Processing...' : activeTab === 'compress' ? 'Compress File' : 'Decompress File'}
                  </Button>
                  
                  {stats && (
                    <Button variant="secondary" onClick={downloadFile} icon={Download}>
                      {activeTab === 'compress' ? 'Download Archive' : 'Download Original'}
                    </Button>
                  )}
                </div>
              </Card>

              {/* Warning for .huff files */}
              {activeTab === 'compress' && stats && (
                <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-900/30 p-4 rounded-lg flex items-start gap-3">
                   <AlertTriangle className="w-6 h-6 text-red-600 dark:text-red-400 flex-shrink-0 mt-1" />
                   <div>
                     <h4 className="font-bold text-red-900 dark:text-red-200">⚠️ IMPORTANT: Do NOT open the downloaded file!</h4>
                     <p className="text-sm text-red-800 dark:text-red-300 mt-1">
                       The <code>.huff</code> file is a custom archive. Windows/Mac cannot open it directly.
                     </p>
                     <p className="text-sm text-red-800 dark:text-red-300 mt-2 font-semibold">
                       Come back here and use "Decompress" to get your original file back.
                     </p>
                   </div>
                </div>
              )}

              {/* Stats Card */}
              {stats && (
                <Card className="!bg-gradient-to-r !from-indigo-600 !to-purple-600 !text-white !border-none">
                  <div className="grid grid-cols-3 gap-4 text-center">
                    <div>
                      <div className="text-indigo-200 text-sm mb-1">{activeTab === 'compress' ? 'Original' : 'Compressed'}</div>
                      <div className="text-2xl font-bold">{formatBytes(stats.original)}</div>
                    </div>
                    <div className="flex flex-col items-center justify-center">
                      <ArrowRight className="w-6 h-6 text-indigo-300" />
                      {stats.ratio && (
                        <span className="text-xs bg-white/20 px-2 py-1 rounded-full mt-1">
                          {stats.ratio}% Saved
                        </span>
                      )}
                    </div>
                    <div>
                      <div className="text-indigo-200 text-sm mb-1">{activeTab === 'compress' ? 'Compressed' : 'Restored'}</div>
                      <div className="text-2xl font-bold">{formatBytes(stats.compressed)}</div>
                    </div>
                  </div>
                </Card>
              )}
            </div>

            {/* Info Panel */}
            <div className="space-y-6">
              <Card className="h-full">
                <div className="flex items-center space-x-2 mb-4">
  <HelpCircle className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
  <h3 className="font-bold text-gray-900 dark:text-white">FAQ</h3>
</div>

<div className="space-y-4 text-sm text-gray-600 dark:text-slate-400">
      <p>
        <span className="font-semibold text-gray-900 dark:text-gray-200">1. It is not a PDF anymore.</span><br/>
        Compression scrambles the file structure. It cannot be opened until restored.
      </p>

      <p>
        <span className="font-semibold text-gray-900 dark:text-gray-200">2. It uses Huffman Coding.</span><br/>
        We build a mathematical tree based on character frequency to save space.
      </p>

      <p>
        <span className="font-semibold text-gray-900 dark:text-gray-200">3. Can I decompress it anywhere?</span><br/>
        No — only this app can restore the file. The <code>.huff</code> format is custom and not supported by standard software.
      </p>

      <p>
        <span className="font-semibold text-gray-900 dark:text-gray-200">4. Is compression reversible?</span><br/>
        Yes — Huffman encoding is fully lossless. You will get the exact same file back after decompression.
      </p>
  </div>


                {frequencyMap && (
                  <div className="mt-8 border-t border-gray-100 dark:border-slate-700 pt-4">
                    <h4 className="font-semibold text-gray-900 dark:text-white mb-3">Byte Frequency</h4>
                    <div className="space-y-2">
                      {Array.from(frequencyMap.entries())
                        .sort((a, b) => b[1] - a[1])
                        .slice(0, 5)
                        .map(([byte, freq]) => (
                          <div key={byte} className="flex justify-between items-center text-xs">
                            <span className="font-mono bg-gray-100 dark:bg-slate-700 dark:text-gray-300 px-2 py-1 rounded">Byte {byte}</span>
                            <div className="flex-1 mx-3 h-2 bg-gray-100 dark:bg-slate-700 rounded-full overflow-hidden">
                              <div 
                                className="h-full bg-indigo-500 dark:bg-indigo-400 rounded-full"
                                style={{ width: `${(freq / Math.max(...frequencyMap.values())) * 100}%` }}
                              />
                            </div>
                            <span className="text-gray-500 dark:text-slate-500">{freq}</span>
                          </div>
                        ))}
                    </div>
                  </div>
                )}
              </Card>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}