import JSZip from 'jszip';

export async function createZip(markdown, images, filename) {
  const zip = new JSZip();
  
  // Add markdown file
  zip.file(`${filename}.md`, markdown);
  
  // Add images folder
  const imgFolder = zip.folder('images');
  for (const img of images) {
    imgFolder.file(img.name, img.blob);
  }
  
  const content = await zip.generateAsync({ type: 'blob' });
  return content;
}
